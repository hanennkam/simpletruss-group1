package smartdesk.http;

import java.util.Map;
import smartdesk.model.User;

/**
 * One incoming API request, already parsed: method, path, JSON body and the bearer token.
 * The logged-in user is filled in by the auth check in {@link smartdesk.App}.
 */
public final class Request {
    private final String method;
    private final String path;
    private final Map<String, Object> body;
    private final String bearerToken;
    private Map<String, String> pathParams = Map.of();
    private User user;

    public Request(String method, String path, Map<String, Object> body, String bearerToken) {
        this.method = method;
        this.path = path;
        this.body = body;
        this.bearerToken = bearerToken;
    }

    public String method() {
        return method;
    }

    public String path() {
        return path;
    }

    /** Fields from the JSON body. Empty when there was no body. */
    public Map<String, Object> body() {
        return body;
    }

    /** The token from "Authorization: Bearer <token>", or null. */
    public String bearerToken() {
        return bearerToken;
    }

    /** A value from the path, e.g. "id" for /api/tickets/:id. */
    public String param(String name) {
        return pathParams.get(name);
    }

    void setPathParams(Map<String, String> params) {
        this.pathParams = params;
    }

    /** The logged-in user. Only set on routes that require login. */
    public User user() {
        if (user == null) throw ApiException.unauthorized("Please log in");
        return user;
    }

    public void setUser(User user) {
        this.user = user;
    }
}
