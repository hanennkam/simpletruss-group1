import { useEffect, useState } from 'react';
import { apiRequest } from '../api/client.ts';

// Small connection check so everyone can see frontend <-> backend is wired up.
export function BackendStatus() {
  const [status, setStatus] = useState<'checking' | 'ok' | 'down'>('checking');

  useEffect(() => {
    apiRequest<{ status: string }>('/health')
      .then(() => setStatus('ok'))
      .catch(() => setStatus('down'));
  }, []);

  return <span className={`badge badge-${status}`}>Backend: {status}</span>;
}
