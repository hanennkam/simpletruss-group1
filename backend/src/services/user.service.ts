import type { User } from '@app/shared';
import { userRepository } from '../repositories/user.repository.ts';

// Service = business logic. Controllers call this, never the repository directly.
export const userService = {
  listUsers(): User[] {
    return userRepository.findAll();
  },
};
