package smartdesk.db;

import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;

/** The API sends ISO text (2026-12-15T05:04:00.120Z); MySQL stores DATETIME(3) in UTC. */
public final class Times {
    private static final DateTimeFormatter ISO_MILLIS =
            DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'").withZone(ZoneOffset.UTC);

    private Times() {}

    public static LocalDateTime toDb(String iso) {
        return LocalDateTime.ofInstant(Instant.parse(iso), ZoneOffset.UTC);
    }

    public static String fromDb(LocalDateTime time) {
        return ISO_MILLIS.format(time.toInstant(ZoneOffset.UTC));
    }
}
