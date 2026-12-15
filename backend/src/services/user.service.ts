import type { User } from '@app/shared';
import { toPublicUser, type UserRepository } from '../repositories/user.repository.ts';

// Service = business logic. Controllers call this, never the repository directly.
export function createUserService(users: UserRepository) {
  return {
    /** People a ticket can be assigned to: the IT support team. */
    listAssignees(): User[] {
      return users.findByRole('AGENT').map(toPublicUser);
    },
  };
}

export type UserService = ReturnType<typeof createUserService>;
