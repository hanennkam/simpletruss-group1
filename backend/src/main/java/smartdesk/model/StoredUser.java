package smartdesk.model;

/** Internal shape with the password hash. It stays in the repository and auth layer. */
public record StoredUser(String id, String name, String email, Role role, String passwordHash) {

    /** Strips the password hash before a user leaves the backend. */
    public User toPublic() {
        return new User(id, name, email, role);
    }
}
