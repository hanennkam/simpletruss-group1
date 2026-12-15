# Test Cases (Tester owns this file)

Status: ⬜ not run · ✅ pass · ❌ fail (link bug)

## API
Automated in `backend/src/test/java/smartdesk/ApiTests.java` (run `npm test`). Tester: re-check manually in Postman/curl too.
| # | Case | Steps | Expected | Result |
|---|---|---|---|---|
| A1 | Create ticket | POST /tickets with title + description | 201, status OPEN, aiResult present | ✅ auto |
| A2 | Create without title | POST /tickets `{ description }` | 400 VALIDATION_ERROR | ✅ auto |
| A3 | List tickets | GET /tickets | 200, array includes A1 ticket | ✅ auto |
| A4 | Valid transition | PATCH OPEN → IN_PROGRESS | 200, status updated | ✅ auto |
| A5 | Invalid transition | PATCH OPEN → COMPLETED | 400 INVALID_TRANSITION | ✅ auto |
| A6 | Completed is final | PATCH COMPLETED → OPEN | 400 INVALID_TRANSITION | ✅ auto |
| A7 | Assign user | PATCH `{ assigneeId: "u1" }` | 200, assignee set | ✅ auto |
| A8 | Unknown ticket | GET /tickets/does-not-exist | 404 NOT_FOUND | ✅ auto |
| A9 | AI fallback | force classifier error, POST /tickets | 201, aiResult.source = "fallback" | ✅ auto |

## Auth and permissions
Automated in `backend/src/test/java/smartdesk/AuthTests.java` and `ApiTests.java`.

| # | Case | Expected | Result |
|---|---|---|---|
| P1 | Staff lists tickets | sees only own tickets | ✅ auto |
| P2 | Staff opens someone else's ticket | 403 FORBIDDEN | ✅ auto |
| P4 | Staff changes status or assignee | 403 FORBIDDEN | ✅ auto |
| P6 | Admin sees and manages all tickets | 200 | ✅ auto |
| L1 | Wrong password / unknown email | 401, same message | ✅ auto |
| L2 | No token or fake token on /tickets | 401 UNAUTHORIZED | ✅ auto |
| L3 | Logout, then reuse token | 401 | ✅ auto |
| L4 | Register sends role ADMIN | account is still STAFF | ✅ auto |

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
