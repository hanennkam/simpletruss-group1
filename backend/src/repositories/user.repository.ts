import type { User } from '@app/shared';
import { mockUsers } from '../data/mockUsers.ts';

// Repository = data access only. Swap for SQLite later without touching services.
export const userRepository = {
  findAll(): User[] {
    return mockUsers;
  },
  findById(id: string): User | undefined {
    return mockUsers.find((u) => u.id === id);
  },
};
