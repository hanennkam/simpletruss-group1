package smartdesk;

import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.Executors;
import smartdesk.ai.AiClassifier;
import smartdesk.ai.SafeClassifier;
import smartdesk.auth.AuthService;
import smartdesk.auth.SessionStore;
import smartdesk.controller.AuthController;
import smartdesk.controller.TicketController;
import smartdesk.controller.UserController;
import smartdesk.data.DemoTickets;
import smartdesk.http.ApiException;
import smartdesk.http.ApiHandler;
import smartdesk.http.Request;
import smartdesk.http.Response;
import smartdesk.http.Router;
import smartdesk.model.Role;
import smartdesk.repository.InMemoryTicketRepository;
import smartdesk.repository.InMemoryUserRepository;
import smartdesk.repository.TicketRepository;
import smartdesk.repository.UserRepository;
import smartdesk.service.TicketService;
import smartdesk.service.UserService;

/**
 * Wires the layers together and defines the routes:
 * Route -> Controller -> Service -> Repository. Dependencies are passed in, so tests
 * can swap the AI classifier.
 */
public final class App {
    /** Everything under these paths needs login, so unknown routes there answer 401 before 404. */
    private static final List<String> PROTECTED = List.of("/api/tickets", "/api/users");

    private final AuthService authService;
    private final Router router = new Router();
    private HttpServer server;

    public App(AiClassifier classifier, boolean seedDemo) {
        this(classifier, SafeClassifier.DEFAULT_TIMEOUT, seedDemo);
    }

    /** Everything in memory: used by the tests and by STORAGE=memory. */
    public App(AiClassifier classifier, Duration aiTimeout, boolean seedDemo) {
        this(classifier, aiTimeout, new InMemoryUserRepository(), new InMemoryTicketRepository(), seedDemo);
    }

    public App(AiClassifier classifier, Duration aiTimeout, UserRepository userRepository,
            TicketRepository ticketRepository, boolean seedDemo) {
        authService = new AuthService(userRepository, new SessionStore());
        TicketService ticketService = new TicketService(ticketRepository, userRepository, classifier, aiTimeout);

        var auth = new AuthController(authService);
        var users = new UserController(new UserService(userRepository));
        var tickets = new TicketController(ticketService);

        // Public
        router.get("/api/health", request -> Response.ok(Map.of("status", "ok")));
        router.post("/api/auth/login", auth::login);
        router.post("/api/auth/register", auth::register);

        // Logged-in users only
        router.get("/api/auth/me", loggedIn(auth::me));
        router.post("/api/auth/logout", loggedIn(auth::logout));
        router.get("/api/users", loggedIn(onlyRoles(users::list, Role.MANAGER)));
        router.get("/api/tickets", loggedIn(tickets::list));
        router.post("/api/tickets", loggedIn(tickets::create));
        router.post("/api/tickets/classify", loggedIn(tickets::classify));
        router.get("/api/tickets/:id", loggedIn(tickets::get));
        router.patch("/api/tickets/:id", loggedIn(tickets::update));
        router.post("/api/tickets/:id/replies", loggedIn(tickets::reply));

        if (seedDemo) DemoTickets.seed(ticketService, userRepository);
    }

    /** Rejects the request with 401 unless it carries a valid session token. */
    private Router.Handler loggedIn(Router.Handler handler) {
        return request -> {
            request.setUser(authService.authenticate(request.bearerToken()));
            return handler.handle(request);
        };
    }

    /** Rejects with 403 unless the logged-in user has one of the roles. */
    private static Router.Handler onlyRoles(Router.Handler handler, Role... roles) {
        Set<Role> allowed = Set.of(roles);
        return request -> {
            if (!allowed.contains(request.user().role())) {
                throw ApiException.forbidden("You do not have permission to do this");
            }
            return handler.handle(request);
        };
    }

    private void checkLoginForUnknownRoute(Request request) {
        String path = request.path();
        boolean isProtected = PROTECTED.stream().anyMatch(p -> path.equals(p) || path.startsWith(p + "/"));
        if (isProtected) authService.authenticate(request.bearerToken());
    }

    public App start(InetSocketAddress address) throws IOException {
        server = HttpServer.create(address, 0);
        server.createContext("/", new ApiHandler(router, this::checkLoginForUnknownRoute));
        server.setExecutor(Executors.newVirtualThreadPerTaskExecutor());
        server.start();
        return this;
    }

    public int port() {
        return server.getAddress().getPort();
    }

    public void stop() {
        server.stop(0);
    }
}
