import type { AuthResponse, LoginRequest, RegisterRequest, User } from '@app/shared';
import { AppError } from '../middleware/errorHandler.ts';
import { toPublicUser, type UserRepository } from '../repositories/user.repository.ts';
import { hashPassword, verifyPassword } from './password.ts';
import type { SessionStore } from './session.store.ts';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const validation = (message: string) => new AppError(400, 'VALIDATION_ERROR', message);
const unauthorized = (message = 'Please log in') => new AppError(401, 'UNAUTHORIZED', message);

export function createAuthService({ users, sessions }: { users: UserRepository; sessions: SessionStore }) {
  return {
    login(input: Partial<LoginRequest>): AuthResponse {
      if (typeof input.email !== 'string' || typeof input.password !== 'string' || !input.email || !input.password) {
        throw validation('email and password are required');
      }
      const user = users.findByEmail(input.email.trim());
      // Same message for unknown email and wrong password, so attackers can't probe accounts.
      if (!user || !verifyPassword(input.password, user.passwordHash)) {
        throw new AppError(401, 'INVALID_CREDENTIALS', 'Wrong email or password');
      }
      return { token: sessions.create(user.id), user: toPublicUser(user) };
    },

    register(input: Partial<RegisterRequest>): AuthResponse {
      const name = typeof input.name === 'string' ? input.name.trim() : '';
      const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
      const password = typeof input.password === 'string' ? input.password : '';
      if (!name || name.length > 60) throw validation('name is required (max 60 characters)');
      if (!EMAIL_RE.test(email)) throw validation('a valid email is required');
      if (password.length < 8) throw validation('password must be at least 8 characters');
      if (users.findByEmail(email)) throw new AppError(409, 'EMAIL_TAKEN', 'An account with this email already exists');

      // Self-registration is always STAFF. AGENT/ADMIN accounts are created by IT, not by sign-up.
      const user = users.save({ id: users.nextId(), name, email, role: 'STAFF', passwordHash: hashPassword(password) });
      return { token: sessions.create(user.id), user: toPublicUser(user) };
    },

    /** Turns a bearer token into the logged-in user, or throws 401. */
    authenticate(token: string | undefined): User {
      if (!token) throw unauthorized();
      const userId = sessions.getUserId(token);
      const user = userId ? users.findById(userId) : undefined;
      if (!user) throw unauthorized('Your session has expired, please log in again');
      return toPublicUser(user);
    },

    logout(token: string) {
      sessions.delete(token);
    },
  };
}

export type AuthService = ReturnType<typeof createAuthService>;
