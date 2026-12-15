package smartdesk.model;

/** A user as the API returns it. Never contains the password hash (see StoredUser). */
public record User(String id, String name, String email, Role role) {}
