package smartdesk.model;

import java.util.Arrays;
import java.util.Optional;

public enum TicketStatus {
    OPEN,
    IN_PROGRESS,
    COMPLETED;

    /** Reads a status from request JSON. Empty if it is not one of the three values. */
    public static Optional<TicketStatus> parse(Object value) {
        return Arrays.stream(values()).filter(s -> s.name().equals(value)).findFirst();
    }
}
