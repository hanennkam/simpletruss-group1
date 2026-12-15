package smartdesk.service;

import java.util.List;
import smartdesk.model.Role;
import smartdesk.model.StoredUser;
import smartdesk.model.User;
import smartdesk.repository.UserRepository;

public final class UserService {
    private final UserRepository users;

    public UserService(UserRepository users) {
        this.users = users;
    }

    /** People a ticket can be assigned to: the IT support team. */
    public List<User> listAssignees() {
        return users.findByRole(Role.AGENT).stream().map(StoredUser::toPublic).toList();
    }
}
