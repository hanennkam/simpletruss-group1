import { createContext, type ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import type { LoginRequest, RegisterRequest, User } from '@app/shared';
import { authApi } from '../api/auth.ts';
import { SESSION_EXPIRED_EVENT, tokenStore } from '../api/client.ts';

interface AuthState {
  user: User | null;
  /** True while checking a saved token on page load. */
  checking: boolean;
  /** True after the user pressed Log out (as opposed to an expired session). */
  loggedOut: boolean;
  login(body: LoginRequest): Promise<void>;
  register(body: RegisterRequest): Promise<void>;
  logout(): Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(() => tokenStore.get() !== null);
  const [loggedOut, setLoggedOut] = useState(false);

  // On load: if a token was saved, ask the server who it belongs to.
  useEffect(() => {
    if (!tokenStore.get()) return;
    authApi.me()
      .then(setUser)
      .catch(() => tokenStore.clear())
      .finally(() => setChecking(false));
  }, []);

  // Any 401 from the API (expired session, server restarted) logs out.
  useEffect(() => {
    const onExpired = () => setUser(null);
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  }, []);

  const login = useCallback(async (body: LoginRequest) => {
    const res = await authApi.login(body);
    tokenStore.set(res.token);
    setLoggedOut(false);
    setUser(res.user);
  }, []);

  const register = useCallback(async (body: RegisterRequest) => {
    const res = await authApi.register(body);
    tokenStore.set(res.token);
    setLoggedOut(false);
    setUser(res.user);
  }, []);

  const logout = useCallback(async () => {
    await authApi.logout().catch(() => undefined);
    tokenStore.clear();
    setLoggedOut(true);
    setUser(null);
  }, []);

  return <AuthContext.Provider value={{ user, checking, loggedOut, login, register, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

export const ROLE_LABEL: Record<User['role'], string> = { STAFF: 'Staff', MANAGER: 'Manager', AGENT: 'IT Support' };
