package smartdesk.service;

import java.util.List;
import java.util.Map;
import smartdesk.model.TicketStatus;

/**
 * Business rule: status moves one step at a time, and COMPLETED is final.
 *   OPEN -> IN_PROGRESS -> COMPLETED, and IN_PROGRESS -> OPEN (reopen)
 */
public final class TicketRules {
    public static final int TITLE_MAX_LENGTH = 100;
    public static final int DESCRIPTION_MAX_LENGTH = 5000;
    public static final int REPLY_MAX_LENGTH = 2000;

    private static final Map<TicketStatus, List<TicketStatus>> ALLOWED = Map.of(
            TicketStatus.OPEN, List.of(TicketStatus.IN_PROGRESS),
            TicketStatus.IN_PROGRESS, List.of(TicketStatus.COMPLETED, TicketStatus.OPEN),
            TicketStatus.COMPLETED, List.of());

    private TicketRules() {}

    public static boolean canTransition(TicketStatus from, TicketStatus to) {
        return ALLOWED.get(from).contains(to);
    }
}
