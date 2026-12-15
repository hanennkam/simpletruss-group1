package smartdesk.http;

import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/** Maps "METHOD /path/:param" to a handler. Path segments starting with ':' are parameters. */
public final class Router {

    @FunctionalInterface
    public interface Handler {
        Response handle(Request request) throws Exception;
    }

    private record Route(String method, String[] segments, Handler handler) {}

    private final List<Route> routes = new ArrayList<>();

    public Router get(String path, Handler handler) {
        return add("GET", path, handler);
    }

    public Router post(String path, Handler handler) {
        return add("POST", path, handler);
    }

    public Router patch(String path, Handler handler) {
        return add("PATCH", path, handler);
    }

    private Router add(String method, String path, Handler handler) {
        routes.add(new Route(method, segments(path), handler));
        return this;
    }

    /** Finds the handler for a request and stores its path parameters on it. */
    public Optional<Handler> match(Request request) {
        String[] actual = segments(request.path());
        for (Route route : routes) {
            if (!route.method().equals(request.method()) || route.segments().length != actual.length) continue;
            Map<String, String> params = new HashMap<>();
            boolean matches = true;
            for (int i = 0; i < actual.length && matches; i++) {
                String expected = route.segments()[i];
                if (expected.startsWith(":")) params.put(expected.substring(1), decode(actual[i]));
                else matches = expected.equals(actual[i]);
            }
            if (matches) {
                request.setPathParams(params);
                return Optional.of(route.handler());
            }
        }
        return Optional.empty();
    }

    private static String[] segments(String path) {
        String trimmed = path.replaceAll("^/+|/+$", "");
        return trimmed.isEmpty() ? new String[0] : trimmed.split("/");
    }

    private static String decode(String segment) {
        try {
            return URLDecoder.decode(segment.replace("+", "%2B"), StandardCharsets.UTF_8);
        } catch (IllegalArgumentException malformed) {
            return segment;
        }
    }
}
