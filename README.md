# SmartDesk: AI Service Desk (SimpleTruss Internship 2026, Group 1)

SmartDesk is a simple IT helpdesk. Staff report problems as tickets, the system automatically
classifies each ticket, and the IT support team assigns and tracks it until it is solved.

**Problem:** Staff report IT issues through WhatsApp, calls or walk-ins, so requests get lost,
nobody knows who is handling what, and there is no tracking.

**Solution:** One place to create, classify, assign and track every support request.

### Core flow
1. Staff create a ticket (title + description).
2. AI classifies it as **Bug / Feature / Question** (falls back to *Uncategorized* if AI fails).
3. Support team assigns it to a team member.
4. Status moves **Open → In Progress → Completed**.

## Tech stack
| Part | Choice | Why |
|---|---|---|
| Frontend | React + Vite + TypeScript | Fast dev server, typed API calls |
| Backend | Node + Express + TypeScript | Simple, layered (Route → Controller → Service → Repository) |
| Shared | `shared/` TypeScript types | Frontend and backend use the same `Ticket` / `User` types |
| Storage | In-memory (to start) | Fastest path to a working MVP; repository layer lets us swap to SQLite |
| Tests | Vitest + Supertest | API tests in `backend/tests` |

## Run it
Requires Node 20+.

```bash
npm install
npm run dev
```

- Frontend: http://localhost:5173 (shows "Backend: ok" when connected)
- Backend: http://localhost:3001/api/health

### Demo accounts
All demo accounts use the password `smartdesk123` (set in `backend/src/data/mockUsers.ts`). New sign-ups are always Staff.

| Name | Email | Role | Can do |
|---|---|---|---|
| Liam | liam@smartdesk.test | Staff | Report issues, see own tickets |
| Priya | priya@smartdesk.test | Staff | Report issues, see own tickets |
| Aisyah, Daniel, Mei Ling, Ravi | aisyah@ / daniel@ / meiling@ / ravi@smartdesk.test | IT support | See all, assign, change status |
| Maya | maya@smartdesk.test | Admin | Everything IT support can do |

For a demo with 8 sample tickets already on the board:

```bash
npm run demo
```

Data and logins are in memory, so they reset every time the backend restarts.

To demo what happens when the AI fails, start the backend with the AI switched off:

```bash
AI_MODE=fail npm run dev:backend
```

Other commands:

```bash
npm test            # backend unit + API tests
npm run typecheck   # type-check backend + frontend
```

## Project structure
```
shared/src/index.ts          Shared types (Ticket, User, TicketStatus, AiResult, DTOs)
backend/src/
  routes/                    URL → controller
  controllers/               HTTP in/out only
  services/                  Business rules (validation, status transitions)
  repositories/              Data access (in-memory)
  ai/                        AI classifier module (independent, swappable)
  auth/                      Passwords (scrypt), sessions, login middleware
  middleware/errorHandler.ts AppError → { error: { code, message } }
backend/tests/               API tests
frontend/src/
  api/                       All fetch calls (never inside components)
  pages/                     Board (list), Report issue (create), Ticket detail
  components/                Ticket card, summary + AI triage, badges, loading/error
docs/                        API contract, architecture, test cases, team roles
```

The ticket API follows the same layering: `ticket.routes` → `ticket.controller` → `ticket.service` (+ `ticket.rules`) → `ticket.repository`, with the AI module injected into the service.

## Team workflow
1. **Contract first.** Agree on `docs/api-contract.md` before coding. Change the contract, then `shared/`, then the code.
2. **One branch per task:** `feat/ticket-api`, `feat/list-page`, `feat/ai-classifier`, `test/api-cases`.
3. **Merge to `main` at every checkpoint.** `main` must always run.
4. Checkpoints: 12:00 create + list end to end · 2:30 AI connected · 3:30 feature freeze · 4:00 full walkthrough · 4:30 demo.

## Docs
- [API contract](docs/api-contract.md)
- [Architecture](docs/architecture.md)
- [Test cases](docs/test-cases.md)
- [Team roles](docs/team-roles.md)
- [Workflow & use cases](docs/workflow.md)
