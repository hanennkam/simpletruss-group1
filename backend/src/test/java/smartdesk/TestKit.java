package smartdesk;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import smartdesk.ai.AiClassifier;
import smartdesk.ai.RuleBasedClassifier;
import smartdesk.data.MockUsers;
import smartdesk.http.Json;

/** A very small test runner and HTTP client, so tests need no libraries either. */
final class TestKit {
    static final String AGENT = "aisyah@smartdesk.test"; // u1
    static final String AGENT2 = "daniel@smartdesk.test"; // u2
    static final String MANAGER = "maya@smartdesk.test"; // m1
    static final String STAFF = "liam@smartdesk.test"; // s1
    static final String STAFF2 = "priya@smartdesk.test"; // s2

    private static final HttpClient HTTP = HttpClient.newHttpClient();
    private static int passed;
    private static int failed;

    private TestKit() {}

    @FunctionalInterface
    interface Body {
        void run() throws Exception;
    }

    static void test(String name, Body body) {
        try {
            body.run();
            passed++;
        } catch (Exception | AssertionError e) {
            failed++;
            System.out.println("FAIL  " + name + "\n      " + e.getMessage());
        }
    }

    /** Prints the summary and returns the process exit code. */
    static int report() {
        System.out.println("Tests: " + passed + " passed, " + failed + " failed");
        return failed == 0 ? 0 : 1;
    }

    static void eq(Object expected, Object actual) {
        if (!Objects.equals(expected, actual)) {
            throw new AssertionError("expected <" + expected + "> but got <" + actual + ">");
        }
    }

    static void check(boolean condition, String message) {
        if (!condition) throw new AssertionError(message);
    }

    /** Builds a JSON object: obj("title", "x", "assigneeId", null). */
    static Map<String, Object> obj(Object... keyValues) {
        Map<String, Object> map = new LinkedHashMap<>();
        for (int i = 0; i < keyValues.length; i += 2) map.put((String) keyValues[i], keyValues[i + 1]);
        return map;
    }

    /** One API response. */
    record Reply(int status, Object body) {
        /** Reads a nested field, e.g. get("error", "code"). Null if absent. */
        Object get(String... path) {
            return field(body, path);
        }

        List<?> list() {
            return (List<?>) body;
        }
    }

    static Object field(Object value, String... path) {
        for (String key : path) {
            if (!(value instanceof Map<?, ?> map)) return null;
            value = map.get(key);
        }
        return value;
    }

    /** A running app on a free port, started fresh for a test. */
    static final class Server implements AutoCloseable {
        private final App app;

        Server() throws IOException {
            this(new RuleBasedClassifier());
        }

        Server(AiClassifier classifier) throws IOException {
            app = new App(classifier, false).start(new InetSocketAddress("127.0.0.1", 0));
        }

        String url(String path) {
            return "http://127.0.0.1:" + app.port() + path;
        }

        /** Sends a request. body may be a Map (sent as JSON), a raw String, or null. */
        Reply send(String token, String method, String path, Object body) throws Exception {
            var publisher = body == null
                    ? HttpRequest.BodyPublishers.noBody()
                    : HttpRequest.BodyPublishers.ofString(body instanceof String s ? s : Json.write(body));
            var request = HttpRequest.newBuilder(URI.create(url(path))).method(method, publisher);
            if (body != null) request.header("Content-Type", "application/json");
            if (token != null) request.header("Authorization", "Bearer " + token);
            var response = HTTP.send(request.build(), HttpResponse.BodyHandlers.ofString());
            String text = response.body();
            return new Reply(response.statusCode(), text.isEmpty() ? null : Json.parse(text));
        }

        /** Logs in a demo account. */
        Session as(String email) throws Exception {
            Reply reply = send(null, "POST", "/api/auth/login", obj("email", email, "password", MockUsers.DEMO_PASSWORD));
            eq(200, reply.status());
            return new Session(this, (String) reply.get("token"));
        }

        /** A staff ticket that the manager assigned to Aisyah (u1). Returns its URL. */
        String assignedTicket() throws Exception {
            String url = "/api/tickets/" + as(STAFF).newTicket();
            eq(200, as(MANAGER).patch(url, obj("assigneeId", "u1")).status());
            return url;
        }

        @Override
        public void close() {
            app.stop();
        }
    }

    /** Requests made with a logged-in user's token. */
    record Session(Server server, String token) {
        Reply get(String path) throws Exception {
            return server.send(token, "GET", path, null);
        }

        Reply post(String path, Object body) throws Exception {
            return server.send(token, "POST", path, body);
        }

        Reply patch(String path, Object body) throws Exception {
            return server.send(token, "PATCH", path, body);
        }

        /** Creates a ticket and returns its id. */
        String newTicket() throws Exception {
            Reply reply = post("/api/tickets", ApiTests.VALID);
            eq(201, reply.status());
            return (String) reply.get("id");
        }
    }
}
