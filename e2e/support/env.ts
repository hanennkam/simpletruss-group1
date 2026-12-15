import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Everything the suite needs to know about its own servers and accounts.
//
// The test servers use their OWN ports (3101 / 5273), never the dev ports (3001 / 5173), so a running
// `npm run dev` or `npm run demo` is never touched. Override with E2E_BACKEND_PORT / E2E_FRONTEND_PORT.
export const BACKEND_PORT = Number(process.env.E2E_BACKEND_PORT ?? 3101);
export const FRONTEND_PORT = Number(process.env.E2E_FRONTEND_PORT ?? 5273);
export const API_ORIGIN = `http://127.0.0.1:${BACKEND_PORT}`;
export const APP_ORIGIN = `http://127.0.0.1:${FRONTEND_PORT}`;

const here = path.dirname(fileURLToPath(import.meta.url));

/** E2E_PASSWORD, or else the demo password the backend seeds its accounts with (never written in this suite). */
function password(): string {
  if (process.env.E2E_PASSWORD) return process.env.E2E_PASSWORD;
  const seedFile = path.resolve(here, '../../backend/src/main/java/smartdesk/data/MockUsers.java');
  const found = /DEMO_PASSWORD\s*=\s*"([^"]+)"/.exec(readFileSync(seedFile, 'utf8'));
  if (!found) throw new Error('Set E2E_PASSWORD: the demo password could not be read from MockUsers.java');
  return found[1];
}
export const PASSWORD = password();

export type Who = 'staff' | 'staff2' | 'manager' | 'agent' | 'agent2';

/** The seeded accounts. Each email can be replaced with an environment variable. */
export const EMAIL: Record<Who, string> = {
  staff: process.env.E2E_STAFF_EMAIL ?? 'liam@smartdesk.test',
  staff2: process.env.E2E_STAFF2_EMAIL ?? 'priya@smartdesk.test',
  manager: process.env.E2E_MANAGER_EMAIL ?? 'maya@smartdesk.test',
  agent: process.env.E2E_AGENT_EMAIL ?? 'aisyah@smartdesk.test',
  agent2: process.env.E2E_AGENT2_EMAIL ?? 'daniel@smartdesk.test',
};
