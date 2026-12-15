package smartdesk.data;

import java.util.List;
import smartdesk.model.Role;
import smartdesk.model.User;

/**
 * Demo accounts (in memory, recreated on every restart). All share DEMO_PASSWORD.
 * The password is hashed at startup; it is never stored or returned in plain text.
 */
public final class MockUsers {
    public static final String DEMO_PASSWORD = "smartdesk123";

    public static final List<User> ALL = List.of(
            // IT support team (can be assigned tickets)
            new User("u1", "Aisyah", "aisyah@smartdesk.test", Role.AGENT),
            new User("u2", "Daniel", "daniel@smartdesk.test", Role.AGENT),
            new User("u3", "Mei Ling", "meiling@smartdesk.test", Role.AGENT),
            new User("u4", "Ravi", "ravi@smartdesk.test", Role.AGENT),
            // Manager: confirms the category and assigns
            new User("m1", "Maya", "maya@smartdesk.test", Role.MANAGER),
            // Staff who report issues
            new User("s1", "Liam", "liam@smartdesk.test", Role.STAFF),
            new User("s2", "Priya", "priya@smartdesk.test", Role.STAFF));

    private MockUsers() {}
}
