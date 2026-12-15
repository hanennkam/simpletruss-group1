# End-to-end tests (Playwright)

Automated tests that drive the **real** React frontend and the **real** Java backend. No mocks.

| Project | What it does | Files |
|---|---|---|
| `api` | Calls the backend endpoints directly: login, permissions, category and status rules, the full workflow | `tests/api/*.spec.ts` |
| `ui` | Drives the app in Chromium: sign in, create tickets, triage, assign, reply, complete | `tests/ui/*.spec.ts` |

## Run

```bash
npm install                 # once, from the repo root (installs Playwright 1.65.0)
npm run test:e2e            # everything
npm run test:e2e:api        # only the API tests
npm run test:e2e:ui         # only the browser tests
npm run test:e2e:report     # open the HTML report
```

Playwright 1.65.0 needs Chromium build 1254. If it is missing: `npx playwright install chromium` (about 150 MB, once).
To run one test: `npx playwright test -g "logout invalidates" --project=api` from `e2e/`.
To watch the browser: `npx playwright test --project=ui --headed`.

## Isolation

Each run starts **its own** backend and frontend and stops them afterwards:

| | Dev (`npm run dev`) | Tests |
|---|---|---|
| Backend | 3001, MySQL | **3101**, `STORAGE=memory`, no sample tickets (clean every run) |
| Frontend | 5173 | **5273**, proxying `/api` to 3101 (`vite.e2e.config.ts`) |

`reuseExistingServer` is off: if port 3101 or 5273 is busy the run stops with an error instead of reusing someone else's server. A running dev server is never touched and the tests never write to MySQL.

## Settings (environment variables)

| Variable | Default |
|---|---|
| `E2E_PASSWORD` | the demo password the backend seeds (read from `MockUsers.java`, never written in the tests) |
| `E2E_STAFF_EMAIL`, `E2E_STAFF2_EMAIL` | `liam@` / `priya@smartdesk.test` |
| `E2E_MANAGER_EMAIL` | `maya@smartdesk.test` |
| `E2E_AGENT_EMAIL`, `E2E_AGENT2_EMAIL` | `aisyah@` / `daniel@smartdesk.test` |
| `E2E_BACKEND_PORT`, `E2E_FRONTEND_PORT` | `3101`, `5273` |
| `CI` | when set: one retry, `forbidOnly` |

## Reports

- HTML report: `e2e/reports/html` (`npm run test:e2e:report`)
- Failure screenshots and traces: `e2e/reports/artifacts/<test>/` (open a trace with `npx playwright show-trace <trace.zip>`)

Both folders are ignored by git.

## How the tests are written

- Every test creates its own tickets through the API and uses unique titles, so tests do not depend on each other or on the order they run in. Ticket ids are read from the responses.
- Tests that count tickets register a fresh Staff account first (`api.registerStaff()`), so parallel tests cannot change the count.
- Browser tests sign in with the real form where login is the subject, and otherwise start already signed in with a token from the real login endpoint (`support/ui.ts`).
- Locators are roles, labels and visible text. Playwright waits automatically; there are no fixed sleeps.

## Known regression tests that fail today

These two assert the rule "status never goes backward" and fail because the application still allows `IN_PROGRESS -> OPEN`:

| Test | Why it fails |
|---|---|
| `api` › IT Support › status transitions › rejects a backward step: IN_PROGRESS -> OPEN | `PATCH /api/tickets/:id {status:"OPEN"}` returns 200. `TicketRules.ALLOWED` lists `OPEN` after `IN_PROGRESS` |
| `ui` › IT Support › the screen does not offer a way back to Open once work has started | The "Move back to Open" button is shown on In Progress tickets |

The assertions were not weakened. They pass once the rule is removed from `TicketRules.java` and the button from `TicketDetailPage.tsx`.
