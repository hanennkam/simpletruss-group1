import type { ApiError } from '@app/shared';

// Single place that talks HTTP. Throws an Error with the backend's message on failure,
// so pages only need try/catch to show error feedback.
export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      headers: { 'Content-Type': 'application/json' },
      ...options,
    });
  } catch {
    throw new Error('Cannot reach the server. Is the backend running?');
  }

  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as ApiError | null;
    if (body?.error?.message) throw new Error(body.error.message);
    // 502/503/504 from the dev proxy means the backend is not running
    if (res.status >= 502 && res.status <= 504) throw new Error('Cannot reach the server. Is the backend running?');
    throw new Error(`Request failed (${res.status})`);
  }
  return (await res.json()) as T;
}
