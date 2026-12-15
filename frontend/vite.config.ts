import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Frontend calls /api/... and Vite forwards to the backend, so no CORS/URL juggling.
    proxy: { '/api': 'http://localhost:3001' },
  },
});
