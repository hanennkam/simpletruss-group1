package smartdesk;

import static smartdesk.TestKit.check;
import static smartdesk.TestKit.eq;
import static smartdesk.TestKit.test;

import java.nio.file.Path;
import java.sql.Connection;
import java.util.List;
import smartdesk.db.Database;
import smartdesk.model.AiResult;
import smartdesk.model.Role;
import smartdesk.model.StoredUser;
import smartdesk.model.Ticket;
import smartdesk.model.TicketReply;
import smartdesk.model.TicketStatus;
import smartdesk.model.TicketType;
import smartdesk.repository.JdbcTicketRepository;
import smartdesk.repository.JdbcUserRepository;

/**
 * The MySQL repositories, against a separate database called smartdesk_test (never the real one).
 * Run with: TEST_MYSQL=1 npm test
 */
final class JdbcTests {
    private static final String T1 = "2026-12-15T05:04:00.120Z";
    private static final String T2 = "2026-12-15T05:10:30.007Z";

    private JdbcTests() {}

    static void run() {
        Database db = new Database("jdbc:mysql://127.0.0.1:3306/smartdesk_test?createDatabaseIfNotExist=true&connectionTimeZone=UTC",
                System.getenv().getOrDefault("DB_USER", "root"), System.getenv().getOrDefault("DB_PASSWORD", ""));

        test("J1: users are stored in MySQL and found by id, email and role", () -> {
            var users = fresh(db).users;
            StoredUser liam = users.save(new StoredUser(users.nextId(), "Liam", "liam@x.test", Role.STAFF, "salt:hash"));
            StoredUser ana = users.save(new StoredUser(users.nextId(), "Ana", "ana@x.test", Role.AGENT, "salt:hash2"));
            eq(liam, users.findById(liam.id()).orElseThrow());
            eq(ana, users.findByEmail("ANA@x.test").orElseThrow());
            eq(List.of(ana), users.findByRole(Role.AGENT));
            check(users.findById("999").isEmpty() && users.findById("abc").isEmpty(), "unknown ids are empty");
            check(Integer.parseInt(users.nextId()) > Integer.parseInt(ana.id()), "ids keep growing");
        });

        test("J2: a ticket with its assignee, category, confirmation and replies survives a round trip", () -> {
            var repos = fresh(db);
            var reporter = repos.users.save(new StoredUser(repos.users.nextId(), "Liam", "liam@x.test", Role.STAFF, "h")).toPublic();
            var agent = repos.users.save(new StoredUser(repos.users.nextId(), "Ana", "ana@x.test", Role.AGENT, "h")).toPublic();
            var manager = repos.users.save(new StoredUser(repos.users.nextId(), "Maya", "maya@x.test", Role.MANAGER, "h")).toPublic();

            String id = repos.tickets.nextId();
            eq("T-1001", id);
            Ticket open = Ticket.open(id, "Laptop screen is broken", "The screen stays blank.\nSecond line é中", reporter,
                    AiResult.fromAi(TicketType.BUG), T1);
            eq(open, repos.tickets.save(open));
            eq(open, repos.tickets.findById(id).orElseThrow());

            Ticket worked = open.withCategory(TicketType.FEATURE, manager, T2).withAssignee(agent, T2).withStatus(TicketStatus.IN_PROGRESS, T2);
            repos.tickets.save(worked);
            Ticket withReplies = worked
                    .withReply(new TicketReply(id + "-R1", agent, "Please restart it.", T2))
                    .withReply(new TicketReply(id + "-R2", reporter, "Done, still blank.", T2));
            repos.tickets.save(withReplies);
            repos.tickets.save(withReplies); // saving again must not duplicate the replies

            Ticket loaded = repos.tickets.findById(id).orElseThrow();
            eq(withReplies, loaded);
            eq(TicketType.BUG, loaded.aiResult().type()); // what the AI said is kept
            eq(TicketType.FEATURE, loaded.category());
            eq(2, loaded.replies().size());
        });

        test("J3: findAll is newest first, and unknown or malformed ids are not found", () -> {
            var repos = fresh(db);
            var reporter = repos.users.save(new StoredUser(repos.users.nextId(), "Liam", "liam@x.test", Role.STAFF, "h")).toPublic();
            repos.tickets.save(Ticket.open(repos.tickets.nextId(), "First", "d", reporter, AiResult.FALLBACK, T1));
            repos.tickets.save(Ticket.open(repos.tickets.nextId(), "Second", "d", reporter, AiResult.fromAi(TicketType.QUESTION), T2));
            eq(List.of("Second", "First"), repos.tickets.findAll().stream().map(Ticket::title).toList());
            eq("fallback", repos.tickets.findAll().get(1).aiResult().source());
            check(repos.tickets.findById("T-9999").isEmpty() && repos.tickets.findById("nope").isEmpty(), "not found");
            eq("T-1003", repos.tickets.nextId());
        });

        test("J4: MySQL refuses a ticket whose reporter does not exist (foreign key)", () -> {
            var repos = fresh(db);
            var ghost = new smartdesk.model.User("4242", "Ghost", "g@x.test", Role.STAFF);
            try {
                repos.tickets.save(Ticket.open(repos.tickets.nextId(), "t", "d", ghost, AiResult.FALLBACK, T1));
                throw new AssertionError("expected a database error");
            } catch (IllegalStateException expected) {
                check(expected.getMessage().startsWith("Database error"), expected.getMessage());
            }
        });
    }

    private record Repos(JdbcUserRepository users, JdbcTicketRepository tickets) {}

    /** Empty tables, then new repositories (they read the highest ids at start). */
    private static Repos fresh(Database db) throws Exception {
        db.applySchema(Path.of(System.getProperty("smartdesk.schema")));
        db.clearTickets();
        try (Connection c = db.connection()) {
            c.createStatement().executeUpdate("DELETE FROM users");
        }
        return new Repos(new JdbcUserRepository(db), new JdbcTicketRepository(db));
    }
}
