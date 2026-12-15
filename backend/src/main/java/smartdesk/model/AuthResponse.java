package smartdesk.model;

/** Returned by login and register. The frontend sends the token back as "Authorization: Bearer <token>". */
public record AuthResponse(String token, User user) {}
