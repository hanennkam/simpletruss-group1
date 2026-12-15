import { createApp } from './app.ts';

// BACKEND_PORT (not PORT) so tools that set PORT for the frontend don't move the backend.
const PORT = Number(process.env.BACKEND_PORT ?? 3001);

// `--seed` (used by `npm run demo`) loads sample tickets.
createApp({ seedDemo: process.argv.includes('--seed') }).listen(PORT, () => {
  console.log(`Backend running on http://localhost:${PORT}`);
});
