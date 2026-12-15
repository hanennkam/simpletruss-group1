package smartdesk;

import java.net.InetSocketAddress;
import java.nio.file.Path;
import java.util.Arrays;
import smartdesk.ai.SafeClassifier;
import smartdesk.auth.PasswordHasher;
import smartdesk.data.MockUsers;
import smartdesk.db.Database;
import smartdesk.model.StoredUser;
import smartdesk.repository.InMemoryTicketRepository;
import smartdesk.repository.InMemoryUserRepository;
import smartdesk.repository.JdbcTicketRepository;
import smartdesk.repository.JdbcUserRepository;
import smartdesk.repository.TicketRepository;
import smartdesk.repository.UserRepository;

/**
 * Starts the SmartDesk API.
 *   BACKEND_PORT  port to listen on (default 3001). Not PORT, so tools that set PORT for the frontend don't move it.
 *   STORAGE       mysql (default) or memory. See Database for DB_URL, DB_USER and DB_PASSWORD.
 *   AI_MODE=fail  simulate an AI outage (every ticket falls back to UNCATEGORIZED)
 *   --seed        start from the sample tickets (used by `npm run demo`). With MySQL this replaces all tickets.
 */
public final class Main {
    public static void main(String[] args) throws Exception {
        int port = Integer.parseInt(System.getenv().getOrDefault("BACKEND_PORT", "3001"));
        boolean seed = Arrays.asList(args).contains("--seed");

        UserRepository users;
        TicketRepository tickets;
        if ("memory".equals(System.getenv("STORAGE"))) {
            users = new InMemoryUserRepository();
            tickets = new InMemoryTicketRepository();
            System.out.println("[storage] in memory: data is lost when the server stops");
        } else {
            Database db = Database.fromEnv();
            try {
                db.applySchema(Path.of(System.getProperty("smartdesk.schema", "db/schema.sql")));
                users = new JdbcUserRepository(db);
                tickets = new JdbcTicketRepository(db);
                addDemoAccounts(users);
                if (seed) db.clearTickets();
            } catch (Exception e) {
                System.err.println("Cannot use MySQL at " + db.describe() + ": " + e.getMessage());
                System.err.println("Start MySQL, or run with STORAGE=memory to keep the data in memory.");
                System.exit(1);
                return;
            }
            System.out.println("[storage] MySQL " + db.describe());
        }

        App app = new App(SafeClassifier.fromEnv(System.getenv("AI_MODE")), SafeClassifier.DEFAULT_TIMEOUT, users, tickets, seed);
        // Localhost only: this demo ships with known passwords, so it must not be reachable from the network.
        app.start(new InetSocketAddress("127.0.0.1", port));
        Runtime.getRuntime().addShutdownHook(new Thread(app::stop));
        System.out.println("Backend running on http://localhost:" + port);
    }

    /** The demo accounts are added once; accounts people registered are never touched. */
    private static void addDemoAccounts(UserRepository users) {
        String hash = PasswordHasher.hash(MockUsers.DEMO_PASSWORD);
        MockUsers.ALL.stream().filter(u -> users.findByEmail(u.email()).isEmpty()).forEach(u ->
                users.save(new StoredUser(users.nextId(), u.name(), u.email(), u.role(), hash)));
    }
}
