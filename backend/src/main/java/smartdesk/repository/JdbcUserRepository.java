package smartdesk.repository;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicInteger;
import smartdesk.db.Database;
import smartdesk.model.Role;
import smartdesk.model.StoredUser;

/** Users in the MySQL table `users`. The API shows user_id as text ("3"). */
public final class JdbcUserRepository implements UserRepository {
    private static final String SELECT = "SELECT user_id, username, email, role, password_hash FROM users ";

    private final Database db;
    private final AtomicInteger counter;

    public JdbcUserRepository(Database db) {
        this.db = db;
        try (Connection c = db.connection(); var rs = c.createStatement().executeQuery("SELECT COALESCE(MAX(user_id), 0) FROM users")) {
            rs.next();
            counter = new AtomicInteger(rs.getInt(1));
        } catch (SQLException e) {
            throw new IllegalStateException("Database error: " + e.getMessage(), e);
        }
    }

    @Override
    public Optional<StoredUser> findById(String id) {
        try {
            return one("WHERE user_id = ?", Integer.parseInt(id));
        } catch (NumberFormatException e) {
            return Optional.empty();
        }
    }

    @Override
    public Optional<StoredUser> findByEmail(String email) {
        return one("WHERE email = ?", email.toLowerCase(Locale.ROOT));
    }

    @Override
    public List<StoredUser> findByRole(Role role) {
        return query("WHERE role = ? ORDER BY user_id", role.name());
    }

    @Override
    public String nextId() {
        return String.valueOf(counter.incrementAndGet());
    }

    @Override
    public StoredUser save(StoredUser user) {
        String sql = "INSERT INTO users (user_id, username, email, role, password_hash) VALUES (?, ?, ?, ?, ?) "
                + "ON DUPLICATE KEY UPDATE username = VALUES(username), email = VALUES(email), role = VALUES(role), "
                + "password_hash = VALUES(password_hash)";
        try (Connection c = db.connection(); PreparedStatement s = c.prepareStatement(sql)) {
            s.setInt(1, Integer.parseInt(user.id()));
            s.setString(2, user.name());
            s.setString(3, user.email().toLowerCase(Locale.ROOT));
            s.setString(4, user.role().name());
            s.setString(5, user.passwordHash());
            s.executeUpdate();
            return user;
        } catch (SQLException e) {
            throw new IllegalStateException("Database error: " + e.getMessage(), e);
        }
    }

    private Optional<StoredUser> one(String where, Object value) {
        return query(where, value).stream().findFirst();
    }

    private List<StoredUser> query(String where, Object value) {
        try (Connection c = db.connection(); PreparedStatement s = c.prepareStatement(SELECT + where)) {
            s.setObject(1, value);
            try (ResultSet rs = s.executeQuery()) {
                List<StoredUser> found = new ArrayList<>();
                while (rs.next()) {
                    found.add(new StoredUser(String.valueOf(rs.getInt("user_id")), rs.getString("username"),
                            rs.getString("email"), Role.valueOf(rs.getString("role")), rs.getString("password_hash")));
                }
                return found;
            }
        } catch (SQLException e) {
            throw new IllegalStateException("Database error: " + e.getMessage(), e);
        }
    }
}
