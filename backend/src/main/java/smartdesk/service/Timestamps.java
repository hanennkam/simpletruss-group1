package smartdesk.service;

import java.time.Instant;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;

/** Timestamps in the same format as JavaScript's toISOString(), e.g. 2026-12-15T05:04:00.120Z. */
final class Timestamps {
    private static final DateTimeFormatter ISO_MILLIS =
            DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'").withZone(ZoneOffset.UTC);

    private Timestamps() {}

    static String now() {
        return ISO_MILLIS.format(Instant.now());
    }
}
