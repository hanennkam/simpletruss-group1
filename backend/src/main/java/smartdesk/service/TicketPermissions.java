package smartdesk.service;

import smartdesk.model.Role;
import smartdesk.model.Ticket;
import smartdesk.model.User;

/**
 * Who may do what. Checked in the backend, so hiding buttons in the UI is not the only guard.
 *
 * <pre>
 *            | create | see own | see all | assign / change status
 *   STAFF    |   yes  |   yes   |         |
 *   AGENT    |   yes  |   yes   |   yes   |   yes
 *   ADMIN    |   yes  |   yes   |   yes   |   yes
 * </pre>
 */
public final class TicketPermissions {
    private TicketPermissions() {}

    public static boolean canViewAllTickets(User user) {
        return user.role() == Role.AGENT || user.role() == Role.ADMIN;
    }

    public static boolean canViewTicket(User user, Ticket ticket) {
        return canViewAllTickets(user) || ticket.reporter().id().equals(user.id());
    }

    public static boolean canManageTickets(User user) {
        return user.role() == Role.AGENT || user.role() == Role.ADMIN;
    }
}
