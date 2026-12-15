# SmartDesk Architecture (fill in during the day)

## Overview
```
Browser (React)  →  /api (Vite proxy)  →  Express backend
  token in localStorage,                   requireAuth (Bearer token → user)
  sent as Bearer header                    Route → Controller → Service → Repository (in-memory)
                                                              ↑ ticket.permissions (role checks)
                                                                  ↓
                                                           AI Classifier (interface)
                                                           ├─ RuleBasedClassifier (default)
                                                           └─ fallback on error/timeout
```

## Modules
| Module | Responsibility | Owner |
|---|---|---|
| Ticket API | CRUD, validation, status rule | Backend A |
| AI classifier | classify Bug / Feature / Question, fallback | Backend B |
| Auth | login/register, scrypt passwords, sessions, role middleware | Backend B |
| Users | seeded accounts, IT support team list | Backend B |
| Frontend pages | list, create, detail + UI states | Frontend |
| Tests | API tests, test cases, walkthrough | Tester |

## Key design decisions / trade-offs
- **In-memory storage** instead of a database: fastest to a working MVP; the repository layer means we can swap to SQLite without touching services. (Data resets when the server restarts.)
- **AI behind an interface**: the UI never contains AI logic; a failing AI never blocks ticket creation.
- **Shared types package**: one source of truth for API shapes, so frontend and backend can't drift.
- **Role checks in the service layer** (`ticket.permissions.ts`), not only in the UI: Staff calling the API directly still get 403.
- **Simple session tokens** (random 32 bytes, in memory, 8h) instead of JWT: easy to revoke on logout, nothing to configure. Trade-off: a restart logs everyone out.
- **Self-registration is always Staff**: IT support/Admin accounts are seeded, so nobody can make themselves admin.
- _(add more as you decide them)_
