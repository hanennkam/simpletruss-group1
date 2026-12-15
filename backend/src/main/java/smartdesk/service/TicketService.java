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
import smartdesk.model.TicketReply;
import smartdesk.model.TicketStatus;
import smartdesk.model.TicketType;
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

    /** Managers and IT support see every ticket; staff see only the ones they reported. */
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

    /** Fields: title and description. Only staff report issues. */
    public Ticket createTicket(Map<String, Object> input, User actor) {
        if (!TicketPermissions.canCreate(actor)) throw ApiException.forbidden("Only staff can report new issues");
        if (input.get("assigneeId") != null) throw ApiException.forbidden("Only a manager can assign tickets");
        String title = requireText(input.get("title"), "title", TicketRules.TITLE_MAX_LENGTH);
        String description = requireText(input.get("description"), "description", TicketRules.DESCRIPTION_MAX_LENGTH);

        // The AI never blocks creation: SafeClassifier returns a fallback on error or timeout.
        AiResult aiResult = SafeClassifier.classify(classifier, title, description, aiTimeout);

        return tickets.save(Ticket.open(tickets.nextId(), title, description, actor, aiResult, Timestamps.now()));
    }

    /** What the AI would say for a draft, so staff see it while typing. Nothing is saved. */
    public AiResult previewCategory(Map<String, Object> input, User actor) {
        if (!TicketPermissions.canCreate(actor)) throw ApiException.forbidden("Only staff can report new issues");
        String title = requireText(input.get("title"), "title", TicketRules.TITLE_MAX_LENGTH);
        String description = input.get("description") instanceof String text ? text.strip() : "";
        if (description.length() > TicketRules.DESCRIPTION_MAX_LENGTH) {
            throw ApiException.validation("description is too long");
        }
        return SafeClassifier.classify(classifier, title, description, aiTimeout);
    }

    /**
     * Fields: category and assigneeId (manager), status (assigned IT support). If any field is not
     * allowed or not valid, nothing changes. Synchronized so two updates can't overwrite each other.
     */
    public synchronized Ticket updateTicket(String id, Map<String, Object> input, User actor) {
        Ticket ticket = getTicket(id, actor);

        boolean hasStatus = input.containsKey("status");
        boolean hasAssignee = input.containsKey("assigneeId");
        boolean hasCategory = input.containsKey("category");
        if (!hasStatus && !hasAssignee && !hasCategory) {
            throw ApiException.validation("Provide status, category and/or assigneeId");
        }
        if (hasCategory && !TicketPermissions.canTriage(actor)) {
            throw ApiException.forbidden("Only a manager can change the category");
        }
        if (hasAssignee && !TicketPermissions.canTriage(actor)) {
            throw ApiException.forbidden("Only a manager can assign tickets");
        }
        if (hasStatus && !TicketPermissions.canWorkOn(actor, ticket)) {
            throw ApiException.forbidden("Only the assigned IT support member can change the status");
        }
        if ((hasCategory || hasAssignee) && ticket.status() == TicketStatus.COMPLETED) {
            throw ApiException.validation("Completed tickets are locked");
        }
        if (hasCategory && ticket.status() != TicketStatus.OPEN) {
            throw ApiException.validation("The category can only be changed while the ticket is Open");
        }

        String now = Timestamps.now();
        Ticket updated = ticket;
        if (hasStatus) {
            TicketStatus to = TicketStatus.parse(input.get("status"))
                    .orElseThrow(() -> ApiException.validation("status must be one of " + STATUS_NAMES));
            if (!TicketRules.canTransition(ticket.status(), to)) {
                throw new ApiException(400, "INVALID_TRANSITION",
                        "Cannot move ticket from " + ticket.status() + " to " + to);
            }
            updated = updated.withStatus(to, now);
        }
        if (hasCategory) {
            updated = updated.withCategory(parseCategory(input.get("category")), actor, now);
        }
        if (hasAssignee) {
            Object assigneeId = input.get("assigneeId");
            updated = updated.withAssignee(assigneeId == null ? null : findAssignee(assigneeId), now);
        }
        return tickets.save(updated);
    }

    /** Field: message. The reporter and the assigned IT support member talk here. */
    public synchronized Ticket addReply(String id, Map<String, Object> input, User actor) {
        Ticket ticket = getTicket(id, actor);
        if (!TicketPermissions.canReply(actor, ticket)) {
            throw ApiException.forbidden("Only the reporter and the assigned IT support member can reply");
        }
        if (ticket.status() == TicketStatus.COMPLETED) throw ApiException.validation("Completed tickets are locked");
        String message = requireText(input.get("message"), "message", TicketRules.REPLY_MAX_LENGTH);
        String replyId = id + "-R" + (ticket.replies().size() + 1);
        return tickets.save(ticket.withReply(new TicketReply(replyId, actor, message, Timestamps.now())));
    }

    /** UNCATEGORIZED is only for the AI fallback; a manager must pick a real category. */
    private static TicketType parseCategory(Object value) {
        return Arrays.stream(TicketType.values())
                .filter(t -> t != TicketType.UNCATEGORIZED && t.name().equals(value))
                .findFirst()
                .orElseThrow(() -> ApiException.validation("category must be one of BUG, FEATURE, QUESTION"));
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
