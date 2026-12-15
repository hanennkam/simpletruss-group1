package smartdesk.model;

/** A message from IT support on a ticket. The reporter can read it. */
public record TicketReply(String id, User author, String message, String createdAt) {}
