package smartdesk.controller;

import smartdesk.http.Request;
import smartdesk.http.Response;
import smartdesk.service.TicketService;

/** Controller = HTTP only. Errors thrown by the service become JSON in ApiHandler. */
public final class TicketController {
    private final TicketService service;

    public TicketController(TicketService service) {
        this.service = service;
    }

    public Response list(Request request) {
        return Response.ok(service.listTickets(request.user()));
    }

    public Response get(Request request) {
        return Response.ok(service.getTicket(request.param("id"), request.user()));
    }

    public Response create(Request request) {
        return Response.created(service.createTicket(request.body(), request.user()));
    }

    public Response classify(Request request) {
        return Response.ok(service.previewCategory(request.body(), request.user()));
    }

    public Response reply(Request request) {
        return Response.created(service.addReply(request.param("id"), request.body(), request.user()));
    }

    public Response update(Request request) {
        return Response.ok(service.updateTicket(request.param("id"), request.body(), request.user()));
    }
}
