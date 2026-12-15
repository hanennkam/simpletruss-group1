import { defineConfig, devices } from '@playwright/test';
import { API_ORIGIN, APP_ORIGIN, BACKEND_PORT, FRONTEND_PORT } from './support/env.ts';

// Two projects: "api" talks straight to the Java backend, "ui" drives the real React app in Chromium.
// Playwright starts a fresh, empty backend and frontend for each run and stops them at the end.
// They use their own ports, so a running dev server is never reused or stopped.
export default defineConfig({
  testDir: './tests',
  outputDir: './reports/artifacts', // failure screenshots and traces
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { outputFolder: 'reports/html', open: 'never' }]],
  expect: { timeout: 10_000 },
  use: {
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'api',
      testMatch: 'api/**/*.spec.ts',
      use: { baseURL: API_ORIGIN },
    },
    {
      name: 'ui',
      testMatch: 'ui/**/*.spec.ts',
      use: { ...devices['Desktop Chrome'], channel: 'chromium', baseURL: APP_ORIGIN },
    },
  ],
  webServer: [
    {
      // Java backend, in memory (STORAGE=memory), no sample tickets: a clean slate every run.
      command: 'node run.mjs serve',
      cwd: '../backend',
      env: { ...process.env, STORAGE: 'memory', BACKEND_PORT: String(BACKEND_PORT), AI_MODE: '' } as Record<string, string>,
      url: `${API_ORIGIN}/api/health`,
      reuseExistingServer: false,
      timeout: 120_000,
      gracefulShutdown: { signal: 'SIGTERM', timeout: 5_000 },
    },
    {
      // The real React app through Vite, pointed at the test backend (see vite.e2e.config.ts).
      command: `npx vite --config ../e2e/vite.e2e.config.ts --host 127.0.0.1 --port ${FRONTEND_PORT} --strictPort`,
      cwd: '../frontend',
      url: APP_ORIGIN,
      reuseExistingServer: false,
      timeout: 60_000,
      gracefulShutdown: { signal: 'SIGTERM', timeout: 5_000 },
    },
  ],
});
