package smartdesk.service;

import java.time.Duration;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import smartdesk.ai.AiClassifier;
import smartdesk.ai.SafeClassifier;
import smartdesk.http.ApiException;
import smartdesk.model.AiResult;
import smartdesk.model.Role;
import smartdesk.model.StoredUser;
import smartdesk.model.Ticket;
import smartdesk.model.TicketStatus;
import smartdesk.model.User;
import smartdesk.repository.TicketRepository;
import smartdesk.repository.UserRepository;

/**
 * Business logic and permissions for tickets. Every method takes the logged-in user (actor).
 * It never touches HTTP: input is the request body as a map, output is model objects.
 */
public final class TicketService {
    private static final String STATUS_NAMES =
            Arrays.stream(TicketStatus.values()).map(Enum::name).collect(Collectors.joining(", "));

    private final TicketRepository tickets;
    private final UserRepository users;
    private final AiClassifier classifier;
    private final Duration aiTimeout;

    public TicketService(TicketRepository tickets, UserRepository users, AiClassifier classifier, Duration aiTimeout) {
        this.tickets = tickets;
        this.users = users;
        this.classifier = classifier;
        this.aiTimeout = aiTimeout;
    }

    /** IT support and admin see every ticket; staff see only the ones they reported. */
    public List<Ticket> listTickets(User actor) {
        List<Ticket> all = tickets.findAll();
        if (TicketPermissions.canViewAllTickets(actor)) return all;
        return all.stream().filter(t -> t.reporter().id().equals(actor.id())).toList();
    }

    public Ticket getTicket(String id, User actor) {
        Ticket ticket = tickets.findById(id).orElseThrow(() -> ApiException.notFound("Ticket " + id + " not found"));
        if (!TicketPermissions.canViewTicket(actor, ticket)) {
            throw ApiException.forbidden("You can only view tickets you reported");
        }
        return ticket;
    }

    /** Fields: title, description, and optionally assigneeId (IT support/admin only). */
    public Ticket createTicket(Map<String, Object> input, User actor) {
        String title = requireText(input.get("title"), "title", TicketRules.TITLE_MAX_LENGTH);
        String description = requireText(input.get("description"), "description", TicketRules.DESCRIPTION_MAX_LENGTH);
        User assignee = null;
        if (input.get("assigneeId") != null) {
            if (!TicketPermissions.canManageTickets(actor)) throw ApiException.forbidden("Only IT support can assign tickets");
            assignee = findAssignee(input.get("assigneeId"));
        }

        // The AI never blocks creation: SafeClassifier returns a fallback on error or timeout.
        AiResult aiResult = SafeClassifier.classify(classifier, title, description, aiTimeout);

        String now = Timestamps.now();
        return tickets.save(new Ticket(
                tickets.nextId(), title, description, TicketStatus.OPEN, actor, assignee, aiResult, now, now));
    }

    /** Fields: status and/or assigneeId (null to unassign). Synchronized so two updates can't overwrite each other. */
    public synchronized Ticket updateTicket(String id, Map<String, Object> input, User actor) {
        Ticket ticket = getTicket(id, actor);
        if (!TicketPermissions.canManageTickets(actor)) throw ApiException.forbidden("Only IT support can update tickets");

        boolean hasStatus = input.containsKey("status");
        boolean hasAssignee = input.containsKey("assigneeId");
        if (!hasStatus && !hasAssignee) throw ApiException.validation("Provide status and/or assigneeId");

        Ticket updated = ticket;
        if (hasStatus) {
            TicketStatus to = TicketStatus.parse(input.get("status"))
                    .orElseThrow(() -> ApiException.validation("status must be one of " + STATUS_NAMES));
            if (!TicketRules.canTransition(ticket.status(), to)) {
                throw new ApiException(400, "INVALID_TRANSITION",
                        "Cannot move ticket from " + ticket.status() + " to " + to);
            }
            updated = updated.withStatus(to);
        }
        if (hasAssignee) {
            Object assigneeId = input.get("assigneeId");
            updated = updated.withAssignee(assigneeId == null ? null : findAssignee(assigneeId));
        }
        return tickets.save(updated.withUpdatedAt(Timestamps.now()));
    }

    /** Only IT support (role AGENT) can be assigned tickets. */
    private User findAssignee(Object assigneeId) {
        if (!(assigneeId instanceof String id)) throw ApiException.validation("assigneeId must be a string");
        StoredUser user = users.findById(id).orElseThrow(() -> ApiException.validation("Unknown assigneeId: " + id));
        if (user.role() != Role.AGENT) throw ApiException.validation(user.name() + " is not in the IT support team");
        return user.toPublic();
    }

    private static String requireText(Object value, String field, int max) {
        if (!(value instanceof String text) || text.strip().isEmpty()) throw ApiException.validation(field + " is required");
        String trimmed = text.strip();
        if (trimmed.length() > max) throw ApiException.validation(field + " must be at most " + max + " characters");
        return trimmed;
    }
}
