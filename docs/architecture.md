# SmartDesk Architecture (fill in during the day)

## Overview
```
Browser (React)  →  /api (Vite proxy)  →  Java backend (JDK HttpServer)
  token in localStorage,                   requireAuth (Bearer token → user)
  sent as Bearer header                    Route → Controller → Service → Repository (MySQL)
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
| Auth | login/register, PBKDF2 passwords, sessions, role middleware | Backend B |
| Users | seeded accounts, IT support team list | Backend B |
| Frontend pages | list, create, detail + UI states | Frontend |
| Tests | API tests, test cases, walkthrough | Tester |

## Key design decisions / trade-offs
- **AI behind an interface, Claude optional.** `AiClassifier` has three implementations: keyword rules (default), Claude Haiku (`AI_MODE=claude`, plain JDK HTTP, no SDK) and a failing one for demos. `FallbackClassifier` tries Claude first and the rules second, and `SafeClassifier` adds the 2 s limit and the Uncategorized last resort. Claude's answer must be exactly Bug, Feature or Question, so text inside a ticket cannot invent a category.
- **MySQL through plain JDBC**: no ORM or framework. The service only knows the `TicketRepository` / `UserRepository` interfaces, so the tests use in-memory versions and the app uses the MySQL ones. Design: [database.md](database.md).
- **AI behind an interface**: the UI never contains AI logic; a failing AI never blocks ticket creation.
- **Role checks in the service layer** (`TicketPermissions.java`), not only in the UI: Staff calling the API directly still get 403.
- **Simple session tokens** (random 32 bytes, in memory, 8h) instead of JWT: easy to revoke on logout, nothing to configure. Trade-off: a restart logs everyone out.
- **Self-registration is always Staff**: Manager and IT Support accounts are seeded, so nobody can give themselves more rights.
- **Plain Java, no framework**: the router, JSON reader/writer and error handling are our own code (`http/`), so the team can explain every line. Trade-off: more code to maintain than with Spring, and `Json.java` needs its own tests.
- **Types are written twice**: Java records in `model/` and TypeScript in `shared/`. `docs/api-contract.md` is the source of truth; change it first.
- **Listens on localhost only**: the demo ships with known passwords, so it is not reachable from the network.
- _(add more as you decide them)_
