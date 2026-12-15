package smartdesk.auth;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.HexFormat;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;

/** In-memory sessions: random token -> user id. Restarting the server logs everyone out. */
public final class SessionStore {
    public static final Duration DEFAULT_TTL = Duration.ofHours(8); // one working day

    private record Session(String userId, Instant expiresAt) {}

    private final Map<String, Session> sessions = new ConcurrentHashMap<>();
    private final SecureRandom random = new SecureRandom();
    private final Duration ttl;

    public SessionStore() {
        this(DEFAULT_TTL);
    }

    public SessionStore(Duration ttl) {
        this.ttl = ttl;
    }

    public String create(String userId) {
        byte[] bytes = new byte[32];
        random.nextBytes(bytes);
        String token = HexFormat.of().formatHex(bytes);
        sessions.put(token, new Session(userId, Instant.now().plus(ttl)));
        return token;
    }

    public Optional<String> userIdFor(String token) {
        Session session = sessions.get(token);
        if (session == null) return Optional.empty();
        if (session.expiresAt().isBefore(Instant.now())) {
            sessions.remove(token);
            return Optional.empty();
        }
        return Optional.of(session.userId());
    }

    public void delete(String token) {
        sessions.remove(token);
    }
}
