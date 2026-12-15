package smartdesk.controller;

import smartdesk.auth.AuthService;
import smartdesk.http.Request;
import smartdesk.http.Response;

/** Controller = HTTP only: read the request, call the service, choose the status code. */
public final class AuthController {
    private final AuthService auth;

    public AuthController(AuthService auth) {
        this.auth = auth;
    }

    public Response login(Request request) {
        return Response.ok(auth.login(request.body()));
    }

    public Response register(Request request) {
        return Response.created(auth.register(request.body()));
    }

    public Response me(Request request) {
        return Response.ok(request.user());
    }

    public Response logout(Request request) {
        if (request.bearerToken() != null) auth.logout(request.bearerToken());
        return Response.noContent();
    }
}
