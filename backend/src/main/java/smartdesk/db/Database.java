package smartdesk.db;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.stream.Collectors;

/**
 * MySQL connection settings and helpers. Plain JDBC: the only library is the MySQL driver jar.
 *   DB_URL       default jdbc:mysql://127.0.0.1:3306/smartdesk (created if missing)
 *   DB_USER      default root
 *   DB_PASSWORD  default empty (a local MySQL with no root password)
 */
public final class Database {
    private final String url;
    private final String user;
    private final String password;

    public Database(String url, String user, String password) {
        this.url = url;
        this.user = user;
        this.password = password;
    }

    public static Database fromEnv() {
        return new Database(
                env("DB_URL", "jdbc:mysql://127.0.0.1:3306/smartdesk?createDatabaseIfNotExist=true&connectionTimeZone=UTC"),
                env("DB_USER", "root"),
                env("DB_PASSWORD", ""));
    }

    private static String env(String name, String fallback) {
        String value = System.getenv(name);
        return value == null || value.isBlank() ? fallback : value;
    }

    public Connection connection() throws SQLException {
        return DriverManager.getConnection(url, user, password);
    }

    /** Where the data is, for the start-up message (never includes the password). */
    public String describe() {
        return url.replaceAll("\\?.*", "") + " as " + user;
    }

    /** Creates the tables if they are missing, by running db/schema.sql (safe to repeat). */
    public void applySchema(Path schemaFile) throws SQLException, IOException {
        String sql = Files.readAllLines(schemaFile).stream()
                .filter(line -> !line.strip().startsWith("--"))
                .collect(Collectors.joining("\n"));
        try (Connection c = connection(); Statement s = c.createStatement()) {
            for (String statement : sql.split(";\\s*(\\r?\\n|$)")) {
                if (!statement.isBlank()) s.execute(statement);
            }
        }
    }

    /** Removes every ticket and reply (users stay). Used by `npm run demo` to start from the sample data. */
    public void clearTickets() throws SQLException {
        try (Connection c = connection(); Statement s = c.createStatement()) {
            s.executeUpdate("DELETE FROM ticket_reply");
            s.executeUpdate("DELETE FROM ticket");
        }
    }
}
