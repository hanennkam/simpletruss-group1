# SmartDesk Architecture (fill in during the day)

## Overview
```
Browser (React)  →  /api (Vite proxy)  →  Express backend
                                           Route → Controller → Service → Repository (in-memory)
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
| Users | mock IT support team list | Backend B |
| Frontend pages | list, create, detail + UI states | Frontend |
| Tests | API tests, test cases, walkthrough | Tester |

## Key design decisions / trade-offs
- **In-memory storage** instead of a database: fastest to a working MVP; the repository layer means we can swap to SQLite without touching services. (Data resets when the server restarts.)
- **AI behind an interface**: the UI never contains AI logic; a failing AI never blocks ticket creation.
- **Shared types package**: one source of truth for API shapes, so frontend and backend can't drift.
- _(add more as you decide them)_
