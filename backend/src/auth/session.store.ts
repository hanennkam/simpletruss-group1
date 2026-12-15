import { randomBytes } from 'node:crypto';

const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours, one working day

// In-memory sessions: random token -> user id. Restarting the server logs everyone out.
export function createSessionStore(ttlMs = SESSION_TTL_MS) {
  const sessions = new Map<string, { userId: string; expiresAt: number }>();

  return {
    create(userId: string): string {
      const token = randomBytes(32).toString('hex');
      sessions.set(token, { userId, expiresAt: Date.now() + ttlMs });
      return token;
    },
    getUserId(token: string): string | undefined {
      const session = sessions.get(token);
      if (!session) return undefined;
      if (session.expiresAt < Date.now()) {
        sessions.delete(token);
        return undefined;
      }
      return session.userId;
    },
    delete(token: string) {
      sessions.delete(token);
    },
  };
}

export type SessionStore = ReturnType<typeof createSessionStore>;
