import path from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The frontend's own vite.config.ts always proxies /api to the dev backend on port 3001.
// For tests we serve the same app, unchanged, but proxy to the test backend instead.
const backend = `http://127.0.0.1:${process.env.E2E_BACKEND_PORT ?? 3101}`;

export default defineConfig({
  root: path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../frontend'),
  plugins: [react()],
  server: { proxy: { '/api': backend } },
});
