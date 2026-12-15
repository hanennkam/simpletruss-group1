package smartdesk.auth;

import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.regex.Pattern;
import smartdesk.http.ApiException;
import smartdesk.model.AuthResponse;
import smartdesk.model.Role;
import smartdesk.model.StoredUser;
import smartdesk.model.User;
import smartdesk.repository.UserRepository;

/** Login, registration and turning a token back into the logged-in user. */
public final class AuthService {
    private static final Pattern EMAIL = Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$");
    /** Checked when the email is unknown, so a wrong email takes as long as a wrong password. */
    private static final String DUMMY_HASH = PasswordHasher.hash("not-a-real-password");

    private final UserRepository users;
    private final SessionStore sessions;

    public AuthService(UserRepository users, SessionStore sessions) {
        this.users = users;
        this.sessions = sessions;
    }

    public AuthResponse login(Map<String, Object> input) {
        if (!(input.get("email") instanceof String email) || !(input.get("password") instanceof String password)
                || email.isEmpty() || password.isEmpty()) {
            throw ApiException.validation("email and password are required");
        }
        Optional<StoredUser> user = users.findByEmail(email.strip());
        boolean passwordOk = PasswordHasher.verify(password, user.map(StoredUser::passwordHash).orElse(DUMMY_HASH));
        // Same message for unknown email and wrong password, so nobody can probe which accounts exist.
        if (user.isEmpty() || !passwordOk) {
            throw new ApiException(401, "INVALID_CREDENTIALS", "Wrong email or password");
        }
        return new AuthResponse(sessions.create(user.get().id()), user.get().toPublic());
    }

    public AuthResponse register(Map<String, Object> input) {
        String name = input.get("name") instanceof String s ? s.strip() : "";
        String email = input.get("email") instanceof String s ? s.strip().toLowerCase(Locale.ROOT) : "";
        String password = input.get("password") instanceof String s ? s : "";
        if (name.isEmpty() || name.length() > 60) throw ApiException.validation("name is required (max 60 characters)");
        if (!EMAIL.matcher(email).matches()) throw ApiException.validation("a valid email is required");
        if (password.length() < 8) throw ApiException.validation("password must be at least 8 characters");
        if (users.findByEmail(email).isPresent()) {
            throw new ApiException(409, "EMAIL_TAKEN", "An account with this email already exists");
        }

        // Self-registration is always STAFF. MANAGER/AGENT accounts are set up by IT, not by sign-up.
        StoredUser user = users.save(new StoredUser(users.nextId(), name, email, Role.STAFF, PasswordHasher.hash(password)));
        return new AuthResponse(sessions.create(user.id()), user.toPublic());
    }

    /** Turns a bearer token into the logged-in user, or throws 401. */
    public User authenticate(String token) {
        if (token == null || token.isEmpty()) throw ApiException.unauthorized("Please log in");
        return sessions.userIdFor(token)
                .flatMap(users::findById)
                .map(StoredUser::toPublic)
                .orElseThrow(() -> ApiException.unauthorized("Your session has expired, please log in again"));
    }

    public void logout(String token) {
        sessions.delete(token);
    }
}
