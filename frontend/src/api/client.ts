import type { ApiError } from '@app/shared';

// Session token storage. localStorage keeps you logged in across reloads; it may be unavailable.
const TOKEN_KEY = 'smartdesk.token';
export const tokenStore = {
  get(): string | null {
    try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
  },
  set(token: string) {
    try { localStorage.setItem(TOKEN_KEY, token); } catch { /* ignore */ }
  },
  clear() {
    try { localStorage.removeItem(TOKEN_KEY); } catch { /* ignore */ }
  },
};

/** Fired when the server says the session is no longer valid (401). AuthContext logs out. */
export const SESSION_EXPIRED_EVENT = 'smartdesk:session-expired';

// Single place that talks HTTP. Adds the token, and throws an Error with the backend's
// message on failure, so pages only need try/catch to show error feedback.
export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = tokenStore.get();
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    });
  } catch {
    throw new Error('Cannot reach the server. Is the backend running?');
  }

  if (res.status === 401 && token && !path.startsWith('/auth/login')) {
    tokenStore.clear();
    window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
  }

  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as ApiError | null;
    if (body?.error?.message) throw new Error(body.error.message);
    // 502/503/504 from the dev proxy means the backend is not running
    if (res.status >= 502 && res.status <= 504) throw new Error('Cannot reach the server. Is the backend running?');
    throw new Error(`Request failed (${res.status})`);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}
