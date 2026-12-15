# SmartDesk Workflow (proposal)

Every IT request follows one path: reported, classified by AI, assigned, and tracked until Completed.
The diagrams below are current. [`workflow.html`](workflow.html) is the first proposal, from before the Manager role, and is out of date.

## End-to-end flow

```mermaid
sequenceDiagram
    actor Staff
    participant App as SmartDesk
    participant AI as AI classifier
    actor Manager
    actor IT as IT Support

    Staff->>App: Report issue (title + description)
    App->>AI: classify(), 2s limit
    alt success
        AI-->>App: Bug / Feature / Question
    else error or timeout
        AI-->>App: Uncategorized (fallback)
    end
    Manager->>App: Confirm or change the category
    Manager->>App: Assign an IT Support member
    IT->>App: Reply to the reporter
    Staff->>App: Reply back to IT Support
    IT->>App: Start work, then Resolve
    App-->>Staff: Sees the reply and Completed status
```

## Use cases

```mermaid
flowchart LR
    Staff([Staff])
    Manager([Manager])
    IT([IT Support])
    AI[AI classifier]
    subgraph SmartDesk
        C(Create ticket)
        K(Classify ticket)
        V(View tickets and replies)
        F(Confirm or change category)
        A(Assign ticket)
        R(Reply)
        S(Update status)
    end
    Staff --- C & V & R
    Manager --- V & F & A
    IT --- V & R & S
    C -. include .-> K
    K --- AI
```

| Use case | Actor | API | Built by |
|---|---|---|---|
| Create ticket | Staff | `POST /api/tickets` | Frontend · Backend A |
| Classify ticket | AI classifier, automatic | inside `POST /api/tickets` | Backend B |
| View tickets and replies | Staff (own), Manager, IT Support | `GET /api/tickets`, `GET /api/tickets/:id` | Frontend · Backend A |
| Confirm or change category | Manager | `PATCH /api/tickets/:id` | Frontend · Backend B |
| Assign ticket | Manager | `GET /api/users`, `PATCH /api/tickets/:id` | Frontend · Backend A/B |
| Reply | Reporter (Staff), assigned IT Support | `POST /api/tickets/:id/replies` | Frontend · Backend A |
| Update status | Assigned IT Support | `PATCH /api/tickets/:id` | Frontend · Backend A |

## Status rule

```mermaid
stateDiagram-v2
    [*] --> OPEN
    OPEN --> IN_PROGRESS: start work
    IN_PROGRESS --> COMPLETED: resolve
    COMPLETED --> [*]
```

Any other change (e.g. `OPEN → COMPLETED`, `IN_PROGRESS → OPEN`, the same status again, or anything after `COMPLETED`) returns **400 INVALID_TRANSITION**.

## Decisions
- **3 roles.** Staff report, read replies and answer on their own tickets; the Manager confirms the category and assigns; IT Support replies and changes status on tickets assigned to them. The backend enforces this (403), not just the UI.
- **One way only.** Status goes `OPEN → IN_PROGRESS → COMPLETED`, never backward, skipped or repeated. `COMPLETED` is final and locks the ticket.
- **AI categories.** The AI suggests Bug / Feature / Question and the Manager has the last word. Uncategorized only when the AI fails.
