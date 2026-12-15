package smartdesk.model;

/** A message on a ticket, from the reporter or from the assigned IT support member (see author.role). */
public record TicketReply(String id, User author, String message, String createdAt) {}
