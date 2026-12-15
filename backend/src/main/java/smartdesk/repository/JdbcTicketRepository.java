package smartdesk.repository;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicInteger;
import smartdesk.db.Database;
import smartdesk.db.Times;
import smartdesk.model.AiResult;
import smartdesk.model.Role;
import smartdesk.model.Ticket;
import smartdesk.model.TicketReply;
import smartdesk.model.TicketStatus;
import smartdesk.model.TicketType;
import smartdesk.model.User;

/**
 * Tickets in the MySQL tables `ticket` and `ticket_reply` (see db/schema.sql). The API shows ticket 1004 as
 * "T-1004". A ticket is read with joins so it still carries its reporter, assignee and replies.
 */
public final class JdbcTicketRepository implements TicketRepository {
    private static final String SELECT = """
            SELECT t.ticket_id, t.title, t.message, t.status, t.ai_source, t.created_at, t.status_changed_at, t.updated_at,
                   cat.category_name AS category, ai.category_name AS ai_category,
                   rep.user_id AS rep_id, rep.username AS rep_name, rep.email AS rep_email, rep.role AS rep_role,
                   asg.user_id AS asg_id, asg.username AS asg_name, asg.email AS asg_email, asg.role AS asg_role,
                   cnf.user_id AS cnf_id, cnf.username AS cnf_name, cnf.email AS cnf_email, cnf.role AS cnf_role
            FROM ticket t
            JOIN ticket_category cat ON cat.id = t.ticketcategory_id
            JOIN ticket_category ai ON ai.id = t.ai_category_id
            JOIN users rep ON rep.user_id = t.userid
            LEFT JOIN users asg ON asg.user_id = t.assignee_id
            LEFT JOIN users cnf ON cnf.user_id = t.category_confirmed_by
            """;
    private static final String REPLIES = """
            SELECT r.ticket_id, r.reply_message, r.created_at, u.user_id, u.username, u.email, u.role
            FROM ticket_reply r JOIN users u ON u.user_id = r.author_id
            """;
    private static final String CATEGORY_ID = "(SELECT id FROM ticket_category WHERE category_name = ?)";

    private final Database db;
    private final AtomicInteger counter;

    public JdbcTicketRepository(Database db) {
        this.db = db;
        try (Connection c = db.connection(); var rs = c.createStatement().executeQuery("SELECT COALESCE(MAX(ticket_id), 1000) FROM ticket")) {
            rs.next();
            counter = new AtomicInteger(rs.getInt(1));
        } catch (SQLException e) {
            throw new IllegalStateException("Database error: " + e.getMessage(), e);
        }
    }

    @Override
    public List<Ticket> findAll() {
        return load("", null);
    }

    @Override
    public Optional<Ticket> findById(String id) {
        try {
            return load("WHERE t.ticket_id = ? ", numeric(id)).stream().findFirst();
        } catch (NumberFormatException e) {
            return Optional.empty();
        }
    }

    @Override
    public String nextId() {
        return "T-" + counter.incrementAndGet();
    }

    @Override
    public Ticket save(Ticket t) {
        try (Connection c = db.connection()) {
            c.setAutoCommit(false);
            try {
                if (update(c, t) == 0) insert(c, t);
                saveNewReplies(c, t);
                c.commit();
                return t;
            } catch (SQLException | RuntimeException e) {
                c.rollback();
                throw e;
            }
        } catch (SQLException e) {
            throw failure(e);
        }
    }

    private int update(Connection c, Ticket t) throws SQLException {
        String sql = "UPDATE ticket SET ticketcategory_id = " + CATEGORY_ID + ", title = ?, message = ?, status = ?, "
                + "assignee_id = ?, category_confirmed_by = ?, status_changed_at = ?, updated_at = ? WHERE ticket_id = ?";
        try (PreparedStatement s = c.prepareStatement(sql)) {
            int i = 1;
            s.setString(i++, t.category().name());
            s.setString(i++, t.title());
            s.setString(i++, t.description());
            s.setString(i++, t.status().name());
            s.setObject(i++, userId(t.assignee()));
            s.setObject(i++, userId(t.categoryConfirmedBy()));
            s.setObject(i++, Times.toDb(t.statusChangedAt()));
            s.setObject(i++, Times.toDb(t.updatedAt()));
            s.setInt(i, numeric(t.id()));
            return s.executeUpdate();
        }
    }

    private void insert(Connection c, Ticket t) throws SQLException {
        String sql = "INSERT INTO ticket (ticket_id, ticketcategory_id, title, message, status, userid, assignee_id, "
                + "category_confirmed_by, ai_category_id, ai_source, created_at, status_changed_at, updated_at) "
                + "VALUES (?, " + CATEGORY_ID + ", ?, ?, ?, ?, ?, ?, " + CATEGORY_ID + ", ?, ?, ?, ?)";
        try (PreparedStatement s = c.prepareStatement(sql)) {
            int i = 1;
            s.setInt(i++, numeric(t.id()));
            s.setString(i++, t.category().name());
            s.setString(i++, t.title());
            s.setString(i++, t.description());
            s.setString(i++, t.status().name());
            s.setObject(i++, userId(t.reporter()));
            s.setObject(i++, userId(t.assignee()));
            s.setObject(i++, userId(t.categoryConfirmedBy()));
            s.setString(i++, t.aiResult().type().name());
            s.setString(i++, t.aiResult().source());
            s.setObject(i++, Times.toDb(t.createdAt()));
            s.setObject(i++, Times.toDb(t.statusChangedAt()));
            s.setObject(i, Times.toDb(t.updatedAt()));
            s.executeUpdate();
        }
    }

    /** Replies are only ever added, so the new ones are the tail of the list. */
    private void saveNewReplies(Connection c, Ticket t) throws SQLException {
        int stored;
        try (PreparedStatement s = c.prepareStatement("SELECT COUNT(*) FROM ticket_reply WHERE ticket_id = ?")) {
            s.setInt(1, numeric(t.id()));
            try (ResultSet rs = s.executeQuery()) {
                rs.next();
                stored = rs.getInt(1);
            }
        }
        String sql = "INSERT INTO ticket_reply (ticket_id, author_id, reply_message, created_at) VALUES (?, ?, ?, ?)";
        for (TicketReply reply : t.replies().subList(stored, t.replies().size())) {
            try (PreparedStatement s = c.prepareStatement(sql)) {
                s.setInt(1, numeric(t.id()));
                s.setInt(2, Integer.parseInt(reply.author().id()));
                s.setString(3, reply.message());
                s.setObject(4, Times.toDb(reply.createdAt()));
                s.executeUpdate();
            }
        }
    }

    private List<Ticket> load(String where, Integer id) {
        try (Connection c = db.connection()) {
            Map<Integer, List<TicketReply>> replies = loadReplies(c, id);
            try (PreparedStatement s = c.prepareStatement(SELECT + where + "ORDER BY t.created_at DESC, t.ticket_id DESC")) {
                if (id != null) s.setInt(1, id);
                try (ResultSet rs = s.executeQuery()) {
                    List<Ticket> tickets = new ArrayList<>();
                    while (rs.next()) {
                        int ticketId = rs.getInt("ticket_id");
                        tickets.add(new Ticket("T-" + ticketId, rs.getString("title"), rs.getString("message"),
                                TicketStatus.valueOf(rs.getString("status")), TicketType.valueOf(rs.getString("category")),
                                user(rs, "cnf"), user(rs, "rep"), user(rs, "asg"),
                                new AiResult(TicketType.valueOf(rs.getString("ai_category")), rs.getString("ai_source")),
                                List.copyOf(replies.getOrDefault(ticketId, List.of())),
                                time(rs, "created_at"), time(rs, "status_changed_at"), time(rs, "updated_at")));
                    }
                    return tickets;
                }
            }
        } catch (SQLException e) {
            throw failure(e);
        }
    }

    private Map<Integer, List<TicketReply>> loadReplies(Connection c, Integer id) throws SQLException {
        String sql = REPLIES + (id == null ? "" : "WHERE r.ticket_id = ? ") + "ORDER BY r.ticket_id, r.id";
        Map<Integer, List<TicketReply>> byTicket = new HashMap<>();
        try (PreparedStatement s = c.prepareStatement(sql)) {
            if (id != null) s.setInt(1, id);
            try (ResultSet rs = s.executeQuery()) {
                while (rs.next()) {
                    int ticketId = rs.getInt("ticket_id");
                    List<TicketReply> list = byTicket.computeIfAbsent(ticketId, k -> new ArrayList<>());
                    User author = new User(String.valueOf(rs.getInt("user_id")), rs.getString("username"),
                            rs.getString("email"), Role.valueOf(rs.getString("role")));
                    list.add(new TicketReply("T-" + ticketId + "-R" + (list.size() + 1), author,
                            rs.getString("reply_message"), time(rs, "created_at")));
                }
            }
        }
        return byTicket;
    }

    /** A joined user, or null when the LEFT JOIN found nobody. */
    private static User user(ResultSet rs, String prefix) throws SQLException {
        int id = rs.getInt(prefix + "_id");
        if (rs.wasNull()) return null;
        return new User(String.valueOf(id), rs.getString(prefix + "_name"), rs.getString(prefix + "_email"),
                Role.valueOf(rs.getString(prefix + "_role")));
    }

    private static String time(ResultSet rs, String column) throws SQLException {
        return Times.fromDb(rs.getObject(column, LocalDateTime.class));
    }

    private static Integer userId(User user) {
        return user == null ? null : Integer.valueOf(user.id());
    }

    private static int numeric(String ticketId) {
        return Integer.parseInt(ticketId.startsWith("T-") ? ticketId.substring(2) : ticketId);
    }

    private static IllegalStateException failure(SQLException e) {
        return new IllegalStateException("Database error: " + e.getMessage(), e);
    }
}
