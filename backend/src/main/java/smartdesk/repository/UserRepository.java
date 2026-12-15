package smartdesk.repository;

import java.util.List;
import java.util.Optional;
import smartdesk.model.Role;
import smartdesk.model.StoredUser;

/** Data access for users. Only the auth layer sees password hashes. */
public interface UserRepository {
    Optional<StoredUser> findById(String id);

    /** Emails are compared in lower case. */
    Optional<StoredUser> findByEmail(String email);

    List<StoredUser> findByRole(Role role);

    String nextId();

    StoredUser save(StoredUser user);
}
