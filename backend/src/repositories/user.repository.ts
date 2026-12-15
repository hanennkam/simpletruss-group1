import type { Role, User } from '@app/shared';
import { DEMO_PASSWORD, mockUsers } from '../data/mockUsers.ts';
import { hashPassword } from '../auth/password.ts';

/** Internal shape: the password hash never leaves the repository/auth layer. */
export interface StoredUser extends User {
  passwordHash: string;
}

export interface UserRepository {
  findById(id: string): StoredUser | undefined;
  findByEmail(email: string): StoredUser | undefined;
  findByRole(role: Role): StoredUser[];
  nextId(): string;
  save(user: StoredUser): StoredUser;
}

// Repository = data access only. In-memory, seeded with the demo accounts.
export function createInMemoryUserRepository(seed: User[] = mockUsers): UserRepository {
  const users = new Map<string, StoredUser>();
  const demoHash = hashPassword(DEMO_PASSWORD);
  for (const u of seed) users.set(u.id, { ...u, passwordHash: demoHash });
  let counter = 0;

  return {
    findById: (id) => users.get(id),
    findByEmail: (email) => [...users.values()].find((u) => u.email === email.toLowerCase()),
    findByRole: (role) => [...users.values()].filter((u) => u.role === role),
    nextId: () => `r${++counter}`,
    save(user) {
      users.set(user.id, user);
      return user;
    },
  };
}

/** Strip the password hash before a user is returned by the API. */
export function toPublicUser({ id, name, email, role }: StoredUser | User): User {
  return { id, name, email, role };
}
