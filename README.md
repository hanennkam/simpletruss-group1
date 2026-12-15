# SmartDesk: AI Service Desk (SimpleTruss Internship 2026, Group 1)

SmartDesk is a simple IT helpdesk. Staff report problems as tickets, the system automatically
classifies each ticket, and the IT support team assigns and tracks it until it is solved.

**Problem:** Staff report IT issues through WhatsApp, calls or walk-ins, so requests get lost,
nobody knows who is handling what, and there is no tracking.

**Solution:** One place to create, classify, assign and track every support request.

### Core flow
1. Staff create a ticket (title + description).
2. AI classifies it as **Bug / Feature / Question** (falls back to *Uncategorized* if AI fails).
3. The **Manager** confirms or changes the category and assigns an IT Support member.
4. **IT Support** replies (Staff can answer back) and moves the status **Open → In Progress → Completed**.

## Tech stack
| Part | Choice | Why |
|---|---|---|
| Frontend | React + Vite + TypeScript | Fast dev server, typed API calls |
| Backend | Plain Java 21, **no framework** (JDK `HttpServer`, plain JDBC). One library: the MySQL driver | Every layer is our own code: Route → Controller → Service → Repository |
| Types | `shared/` TypeScript (frontend) + Java records (backend) | Both follow `docs/api-contract.md` |
| Storage | **MySQL** database `smartdesk` | Tables in [`backend/db/schema.sql`](backend/db/schema.sql); design in [docs/database.md](docs/database.md). `STORAGE=memory` runs without MySQL |
| Tests | Plain Java test runner | Unit + API tests in `backend/src/test` |

## Run it
Requires **JDK 21+** (backend), **Node 20+** (frontend) and a running **MySQL 8+** on `localhost:3306`. No Maven or Gradle.
The run script looks for Java in `JAVA_HOME`, the `PATH`, Android Studio / IntelliJ and Homebrew.
If you have none, install one from https://adoptium.net.

```bash
npm install
npm run dev
```

The first start downloads the MySQL driver into `backend/lib/` (about 2.6 MB, checksum verified), creates the database `smartdesk` and its tables, and adds the demo accounts. Nothing else to set up.

By default it connects as `root` with no password. Change that with environment variables (`DB_URL`, `DB_USER`, `DB_PASSWORD`). No MySQL? Run `STORAGE=memory npm run dev` and the data stays in memory.

- Frontend: http://localhost:5173 (shows "Backend: ok" when connected)
- Backend: http://localhost:3001/api/health

### Demo accounts
All demo accounts use the password `smartdesk123` (set in `backend/src/main/java/smartdesk/data/MockUsers.java`). New sign-ups are always Staff.

| Name | Email | Role | Can do |
|---|---|---|---|
| Liam, Priya | liam@ / priya@smartdesk.test | Staff | Report issues, see own tickets, reply to IT Support |
| Maya | maya@smartdesk.test | Manager | See all, confirm or change category (only while Open), assign |
| Aisyah, Daniel, Mei Ling, Ravi | aisyah@ / daniel@ / meiling@ / ravi@smartdesk.test | IT Support | See all; reply and change status on assigned tickets |

For a demo with 8 sample tickets already on the board:

```bash
npm run demo
```

The demo replaces all tickets with the sample ones each time it starts (accounts people registered are kept). `npm run dev` keeps whatever is in the database. Logins (sessions) are in memory, so everyone is logged out when the backend restarts.

### AI classification

By default the category comes from keyword rules inside the backend. Nothing leaves your computer and it needs no key.

To let **Claude Haiku** classify instead, with the keyword rules as the safety net:

```bash
export ANTHROPIC_API_KEY=your-key   # never commit this
AI_MODE=claude npm run dev
```

Optional: `ANTHROPIC_MODEL` (default `claude-haiku-5-5`). If Claude fails, is slower than about 1.5 s, or gives an unusable answer, the keyword rules answer instead. If both fail, the ticket is saved as Uncategorized. With `AI_MODE=claude` the ticket title and description are sent to Anthropic.

To demo what happens when the AI fails, start the backend with the AI switched off:

```bash
AI_MODE=fail npm run dev:backend
```

Other commands:

```bash
npm test            # backend unit + API tests (in memory)
TEST_MYSQL=1 npm test   # also test the MySQL repositories (database smartdesk_test)
npm run typecheck   # compile backend + type-check frontend
```

End-to-end tests (Playwright, real frontend + backend, isolated servers on ports 3101 / 5273):

```bash
npm run test:e2e            # API + browser tests
npm run test:e2e:report     # open the HTML report
```

Details, settings and the two known failing regression tests: [e2e/README.md](e2e/README.md).

Backend without npm (macOS/Linux, with `javac` on the PATH), from `backend/`:

```bash
javac -d out/main $(find src/main/java -name '*.java')
java -cp out/main smartdesk.Main --seed
```

## Project structure
```
backend/
  run.mjs                    Finds a JDK, compiles, runs or tests
  src/main/java/smartdesk/
    App.java                 Routes and wiring
    http/                    Request/response, router, JSON, error shape
    controller/              HTTP in/out only
    service/                 Business rules and permissions
    repository/              Data access (MySQL, or in memory for tests)
    ai/                      AI classifier module (independent, swappable)
    auth/                    Passwords (PBKDF2), sessions, login
    model/                   Ticket, User, enums
    data/                    Demo accounts and sample tickets
  src/test/java/smartdesk/   Unit + API tests
frontend/src/
  api/                       All fetch calls (never inside components)
  auth/                      Logged-in user, protected pages
  pages/                     Login, register, board, report issue, ticket detail
  components/                Ticket card, AI triage, badges, loading/error
shared/src/index.ts          TypeScript types used by the frontend
docs/                        API contract, architecture, test cases, team roles
```

A ticket request goes `App` route → `TicketController` → `TicketService` (+ `TicketRules`, `TicketPermissions`) → `TicketRepository`, with the AI module passed into the service.

## Team workflow
1. **Contract first.** Agree on `docs/api-contract.md` before coding. Change the contract first, then the Java models and `shared/`, then the code.
2. **One branch per task:** `feat/ticket-api`, `feat/list-page`, `feat/ai-classifier`, `test/api-cases`.
3. **Merge to `main` at every checkpoint.** `main` must always run.
4. Checkpoints: 12:00 create + list end to end · 2:30 AI connected · 3:30 feature freeze · 4:00 full walkthrough · 4:30 demo.

## Docs
- [API contract](docs/api-contract.md)
- [Architecture](docs/architecture.md)
- [Demo script](docs/demo-script.md)
- [Test cases](docs/test-cases.md)
- [Team roles](docs/team-roles.md)
- [Workflow & use cases](docs/workflow.md)
