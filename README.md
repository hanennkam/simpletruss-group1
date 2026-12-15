# Service Desk Mini System (SimpleTruss Internship 2026, Group 1)

A simplified ticketing system: create, list, change status, assign, plus one AI feature.

> The product idea is still being decided. This repo is the shared skeleton everyone builds on.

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

Other commands:

```bash
npm test            # backend API tests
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
  middleware/errorHandler.ts AppError → { error: { code, message } }
backend/tests/               API tests
frontend/src/
  api/                       All fetch calls (never inside components)
  pages/                     List, Create, Detail pages
  components/                Reusable UI pieces
docs/                        API contract, architecture, test cases, team roles
```

`GET /api/users` is a complete example of the layering. Copy its pattern for tickets.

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
