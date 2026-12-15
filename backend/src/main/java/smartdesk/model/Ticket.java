package smartdesk.model;

import java.util.ArrayList;
import java.util.List;

/**
 * A support ticket. Immutable: updates create a copy with the "with..." methods.
 * Field order here is the field order in the JSON response (see docs/api-contract.md).
 */
public record Ticket(
        String id,
        String title,
        String description,
        TicketStatus status,
        TicketType category, // starts as the AI suggestion; a manager can change it
        User categoryConfirmedBy, // null until a manager confirms the category
        User reporter,
        User assignee, // null = unassigned
        AiResult aiResult, // what the AI said, never overwritten
        List<TicketReply> replies, // oldest first
        String createdAt, // ISO-8601, e.g. 2026-12-15T05:04:00.120Z
        String statusChangedAt,
        String updatedAt) {

    /** A new, open, unassigned ticket. */
    public static Ticket open(String id, String title, String description, User reporter, AiResult ai, String now) {
        return new Ticket(id, title, description, TicketStatus.OPEN, ai.type(), null, reporter, null, ai,
                List.of(), now, now, now);
    }

    public Ticket withStatus(TicketStatus newStatus, String time) {
        return new Ticket(id, title, description, newStatus, category, categoryConfirmedBy, reporter, assignee,
                aiResult, replies, createdAt, time, time);
    }

    public Ticket withCategory(TicketType newCategory, User confirmedBy, String time) {
        return new Ticket(id, title, description, status, newCategory, confirmedBy, reporter, assignee,
                aiResult, replies, createdAt, statusChangedAt, time);
    }

    public Ticket withAssignee(User newAssignee, String time) {
        return new Ticket(id, title, description, status, category, categoryConfirmedBy, reporter, newAssignee,
                aiResult, replies, createdAt, statusChangedAt, time);
    }

    public Ticket withReply(TicketReply reply) {
        List<TicketReply> all = new ArrayList<>(replies);
        all.add(reply);
        return new Ticket(id, title, description, status, category, categoryConfirmedBy, reporter, assignee,
                aiResult, List.copyOf(all), createdAt, statusChangedAt, reply.createdAt());
    }
}
