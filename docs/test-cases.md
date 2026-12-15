# Test Cases (Tester owns this file)

Status: ⬜ not run · ✅ pass · ❌ fail (link bug)

## API
| # | Case | Steps | Expected | Result |
|---|---|---|---|---|
| A1 | Create ticket | POST /tickets with title + description | 201, status OPEN, aiResult present | ⬜ |
| A2 | Create without title | POST /tickets `{ description }` | 400 VALIDATION_ERROR | ⬜ |
| A3 | List tickets | GET /tickets | 200, array includes A1 ticket | ⬜ |
| A4 | Valid transition | PATCH OPEN → IN_PROGRESS | 200, status updated | ⬜ |
| A5 | Invalid transition | PATCH OPEN → COMPLETED | 400 INVALID_TRANSITION | ⬜ |
| A6 | Completed is final | PATCH COMPLETED → OPEN | 400 INVALID_TRANSITION | ⬜ |
| A7 | Assign user | PATCH `{ assigneeId: "u1" }` | 200, assignee set | ⬜ |
| A8 | Unknown ticket | GET /tickets/does-not-exist | 404 NOT_FOUND | ⬜ |
| A9 | AI fallback | force classifier error, POST /tickets | 201, aiResult.source = "fallback" | ⬜ |

## UI walkthrough (end to end)
| # | Step | Expected | Result |
|---|---|---|---|
| U1 | Open list with no tickets | empty-state message | ⬜ |
| U2 | Create ticket | loading → success, AI result shown | ⬜ |
| U3 | Submit empty form | error message, no ticket created | ⬜ |
| U4 | Change status on detail page | status updates in list | ⬜ |
| U5 | Try invalid status change | error message from backend shown | ⬜ |
| U6 | Assign user | assignee shown in list | ⬜ |
| U7 | Stop backend, reload | clear "cannot reach server" error | ⬜ |

## Bugs found
| # | Description | Found by | Owner | Status |
|---|---|---|---|---|
