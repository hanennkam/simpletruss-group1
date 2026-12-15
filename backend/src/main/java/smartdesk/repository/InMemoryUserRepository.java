package smartdesk.repository;

import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;
import smartdesk.auth.PasswordHasher;
import smartdesk.data.MockUsers;
import smartdesk.model.Role;
import smartdesk.model.StoredUser;
import smartdesk.model.User;

/** In-memory users, seeded with the demo accounts. Data resets when the server restarts. */
public final class InMemoryUserRepository implements UserRepository {
    private final Map<String, StoredUser> users = new ConcurrentHashMap<>();
    private final AtomicInteger counter = new AtomicInteger();

    public InMemoryUserRepository() {
        String demoHash = PasswordHasher.hash(MockUsers.DEMO_PASSWORD);
        for (User u : MockUsers.ALL) {
            users.put(u.id(), new StoredUser(u.id(), u.name(), u.email(), u.role(), demoHash));
        }
    }

    @Override
    public Optional<StoredUser> findById(String id) {
        return Optional.ofNullable(users.get(id));
    }

    @Override
    public Optional<StoredUser> findByEmail(String email) {
        String wanted = email.toLowerCase(Locale.ROOT);
        return users.values().stream().filter(u -> u.email().equals(wanted)).findFirst();
    }

    @Override
    public List<StoredUser> findByRole(Role role) {
        return users.values().stream()
                .filter(u -> u.role() == role)
                .sorted((a, b) -> a.id().compareTo(b.id()))
                .toList();
    }

    @Override
    public String nextId() {
        return "r" + counter.incrementAndGet();
    }

    @Override
    public StoredUser save(StoredUser user) {
        users.put(user.id(), user);
        return user;
    }
}
