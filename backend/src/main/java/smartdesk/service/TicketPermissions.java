package smartdesk.service;

import smartdesk.model.Role;
import smartdesk.model.Ticket;
import smartdesk.model.User;

/**
 * Who may do what. Checked in the backend, so hiding buttons in the UI is not the only guard.
 *
 * <pre>
 *             | create | see          | category, assign | reply, change status
 *   STAFF     |  yes   | own tickets  |                  |
 *   MANAGER   |        | all tickets  |       yes        |
 *   AGENT     |        | all tickets  |                  | tickets assigned to them
 * </pre>
 */
public final class TicketPermissions {
    private TicketPermissions() {}

    public static boolean canCreate(User user) {
        return user.role() == Role.STAFF;
    }

    public static boolean canViewAllTickets(User user) {
        return user.role() == Role.MANAGER || user.role() == Role.AGENT;
    }

    public static boolean canViewTicket(User user, Ticket ticket) {
        return canViewAllTickets(user) || ticket.reporter().id().equals(user.id());
    }

    /** Confirm or change the category, and assign an IT support member. */
    public static boolean canTriage(User user) {
        return user.role() == Role.MANAGER;
    }

    /** Reply and change status: only the IT support member the ticket is assigned to. */
    public static boolean canWorkOn(User user, Ticket ticket) {
        return user.role() == Role.AGENT && ticket.assignee() != null && ticket.assignee().id().equals(user.id());
    }
}
