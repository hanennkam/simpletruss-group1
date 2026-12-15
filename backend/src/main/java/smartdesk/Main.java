package smartdesk;

import java.net.InetSocketAddress;
import java.util.Arrays;
import smartdesk.ai.SafeClassifier;

/**
 * Starts the SmartDesk API.
 *   BACKEND_PORT  port to listen on (default 3001). Not PORT, so tools that set PORT for the frontend don't move it.
 *   AI_MODE=fail  simulate an AI outage (every ticket falls back to UNCATEGORIZED)
 *   --seed        load sample tickets (used by `npm run demo`)
 */
public final class Main {
    public static void main(String[] args) throws Exception {
        int port = Integer.parseInt(System.getenv().getOrDefault("BACKEND_PORT", "3001"));
        boolean seed = Arrays.asList(args).contains("--seed");

        App app = new App(SafeClassifier.fromEnv(System.getenv("AI_MODE")), seed);
        // Localhost only: this demo ships with known passwords, so it must not be reachable from the network.
        app.start(new InetSocketAddress("127.0.0.1", port));
        Runtime.getRuntime().addShutdownHook(new Thread(app::stop));
        System.out.println("Backend running on http://localhost:" + port);
    }
}
