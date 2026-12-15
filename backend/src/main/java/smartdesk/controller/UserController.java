package smartdesk.controller;

import smartdesk.http.Request;
import smartdesk.http.Response;
import smartdesk.service.UserService;

public final class UserController {
    private final UserService service;

    public UserController(UserService service) {
        this.service = service;
    }

    public Response list(Request request) {
        return Response.ok(service.listAssignees());
    }
}
