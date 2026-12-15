# SmartDesk Workflow (proposal)

Every IT request follows one path: reported, classified by AI, assigned, and tracked until Completed.
Full diagrams: open [`workflow.html`](workflow.html) in a browser.

## End-to-end flow

```mermaid
sequenceDiagram
    actor Staff
    participant App as SmartDesk app
    participant AI as AI classifier
    actor IT as IT support

    Staff->>App: Report issue (title + description)
    Note over App: POST /api/tickets
    alt missing field
        App-->>Staff: 400 VALIDATION_ERROR, form shows error
    else valid
        App->>AI: classify(), 2s limit
        alt success
            AI-->>App: Bug / Feature / Question (source: ai)
        else error or timeout
            AI-->>App: Uncategorized (source: fallback)
        end
        App-->>Staff: Saved as Open, shows type or "AI unavailable"
    end
    IT->>App: Assign member (PATCH assigneeId)
    IT->>App: Start work (PATCH status = IN_PROGRESS)
    IT->>App: Resolve (PATCH status = COMPLETED)
    App-->>Staff: Ticket list shows Completed
```

## Use cases

```mermaid
flowchart LR
    Staff([Staff])
    IT([IT support])
    AI[AI classifier]
    subgraph SmartDesk
        C(Create ticket)
        K(Classify ticket)
        L(View ticket list)
        D(View ticket detail)
        A(Assign ticket)
        S(Update status)
    end
    Staff --- C & L & D
    IT --- L & D & A & S
    C -. include .-> K
    K --- AI
```

| Use case | Actor | API | Built by |
|---|---|---|---|
| Create ticket | Staff | `POST /api/tickets` | Frontend · Backend A |
| Classify ticket | AI classifier, automatic | inside `POST /api/tickets` | Backend B |
| View ticket list | Staff, IT support | `GET /api/tickets` | Frontend · Backend A |
| View ticket detail | Staff, IT support | `GET /api/tickets/:id` | Frontend · Backend A |
| Assign ticket | IT support | `GET /api/users`, `PATCH /api/tickets/:id` | Frontend · Backend A/B |
| Update status | IT support | `PATCH /api/tickets/:id` | Frontend · Backend A |

## Status rule

```mermaid
stateDiagram-v2
    [*] --> OPEN
    OPEN --> IN_PROGRESS: start work
    IN_PROGRESS --> COMPLETED: resolve
    IN_PROGRESS --> OPEN: reopen
    COMPLETED --> [*]
```

Any other change (e.g. `OPEN → COMPLETED`, or anything after `COMPLETED`) returns **400 INVALID_TRANSITION**.

## To agree before coding
- **Login with 3 roles.** Staff report and follow their own tickets; IT support and Admin see the whole board, assign and change status. The backend enforces this (403), not just the UI.
- **Reopen allowed?** Proposed: `IN_PROGRESS → OPEN` allowed, `COMPLETED` is final.
- **AI categories.** Bug / Feature / Question; Uncategorized only when the AI fails.
- **Reporter.** Not stored for now; add a name field later if time allows.
