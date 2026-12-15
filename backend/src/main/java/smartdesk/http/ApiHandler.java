package smartdesk.http;

import com.sun.net.httpserver.Headers;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpHandler;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.function.Consumer;

/**
 * Entry point for every HTTP request: parses the JSON body, finds the route, and turns
 * results and errors into JSON responses in the contract's shape.
 */
public final class ApiHandler implements HttpHandler {
    private static final int MAX_BODY_BYTES = 100 * 1024;

    private final Router router;
    /** Called for unknown routes, so protected areas answer 401 before 404 (like the Node version). */
    private final Consumer<Request> beforeNotFound;

    public ApiHandler(Router router, Consumer<Request> beforeNotFound) {
        this.router = router;
        this.beforeNotFound = beforeNotFound;
    }

    @Override
    public void handle(HttpExchange exchange) throws IOException {
        long started = System.nanoTime();
        String method = exchange.getRequestMethod();
        String path = exchange.getRequestURI().getRawPath();
        Response response;
        try {
            addCorsHeaders(exchange);
            if (method.equals("OPTIONS")) {
                response = preflight(exchange);
            } else {
                response = dispatch(exchange, method, path);
            }
        } catch (ApiException e) {
            response = error(e.status(), e.code(), e.getMessage());
        } catch (Exception e) {
            e.printStackTrace();
            response = error(500, "INTERNAL_ERROR", "Something went wrong");
        }

        try {
            send(exchange, response);
        } finally {
            exchange.close();
            long ms = (System.nanoTime() - started) / 1_000_000;
            if (!Boolean.getBoolean("smartdesk.quiet")) System.out.printf("%s %s %d %dms%n", method, path, response.status(), ms);
        }
    }

    private Response dispatch(HttpExchange exchange, String method, String path) throws Exception {
        Request request = new Request(method, path, readBody(exchange), bearerToken(exchange.getRequestHeaders()));
        var handler = router.match(request);
        if (handler.isEmpty()) {
            beforeNotFound.accept(request);
            throw ApiException.notFound("Route " + method + " " + path + " not found");
        }
        return handler.get().handle(request);
    }

    /** Like express.json(): only JSON bodies are parsed; anything else counts as an empty body. */
    private static Map<String, Object> readBody(HttpExchange exchange) throws IOException {
        String contentType = exchange.getRequestHeaders().getFirst("Content-Type");
        byte[] bytes;
        try (InputStream in = exchange.getRequestBody()) {
            bytes = in.readNBytes(MAX_BODY_BYTES + 1);
        }
        if (bytes.length > MAX_BODY_BYTES) throw ApiException.validation("Request body is too large");
        String text = new String(bytes, StandardCharsets.UTF_8);
        if (contentType == null || !contentType.toLowerCase().contains("json") || text.isBlank()) {
            return new LinkedHashMap<>();
        }
        try {
            Object parsed = Json.parse(text);
            if (parsed instanceof Map<?, ?> map) {
                @SuppressWarnings("unchecked")
                Map<String, Object> body = (Map<String, Object>) map;
                return body;
            }
            return new LinkedHashMap<>(); // a JSON array has no fields
        } catch (Json.ParseException e) {
            throw ApiException.validation("Request body is not valid JSON");
        }
    }

    private static String bearerToken(Headers headers) {
        String header = headers.getFirst("Authorization");
        return header != null && header.startsWith("Bearer ") ? header.substring(7) : null;
    }

    private static void addCorsHeaders(HttpExchange exchange) {
        exchange.getResponseHeaders().set("Access-Control-Allow-Origin", "*");
    }

    private static Response preflight(HttpExchange exchange) {
        Headers out = exchange.getResponseHeaders();
        out.set("Access-Control-Allow-Methods", "GET,HEAD,PUT,PATCH,POST,DELETE");
        String requested = exchange.getRequestHeaders().getFirst("Access-Control-Request-Headers");
        if (requested != null) out.set("Access-Control-Allow-Headers", requested);
        return Response.noContent();
    }

    private static Response error(int status, String code, String message) {
        Map<String, Object> error = new LinkedHashMap<>();
        error.put("code", code);
        error.put("message", message);
        return new Response(status, Map.of("error", error));
    }

    private static void send(HttpExchange exchange, Response response) throws IOException {
        if (response.body() == null) {
            exchange.sendResponseHeaders(response.status(), -1);
            return;
        }
        byte[] bytes = Json.write(response.body()).getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().set("Content-Type", "application/json; charset=utf-8");
        exchange.getResponseHeaders().set("Cache-Control", "no-store");
        exchange.sendResponseHeaders(response.status(), bytes.length);
        try (OutputStream out = exchange.getResponseBody()) {
            out.write(bytes);
        }
    }
}
