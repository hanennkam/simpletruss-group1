package smartdesk.model;

/**
 * A support ticket. Immutable: updates create a copy with the "with..." methods.
 * Field order here is the field order in the JSON response (see docs/api-contract.md).
 */
public record Ticket(
        String id,
        String title,
        String description,
        TicketStatus status,
        User reporter,
        User assignee, // null = unassigned
        AiResult aiResult,
        String createdAt, // ISO-8601, e.g. 2026-12-15T05:04:00.120Z
        String updatedAt) {

    public Ticket withStatus(TicketStatus newStatus) {
        return new Ticket(id, title, description, newStatus, reporter, assignee, aiResult, createdAt, updatedAt);
    }

    public Ticket withAssignee(User newAssignee) {
        return new Ticket(id, title, description, status, reporter, newAssignee, aiResult, createdAt, updatedAt);
    }

    public Ticket withUpdatedAt(String time) {
        return new Ticket(id, title, description, status, reporter, assignee, aiResult, createdAt, time);
    }
}
