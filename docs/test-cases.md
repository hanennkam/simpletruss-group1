# Test Cases (Tester owns this file)

Status: ⬜ not run · ✅ pass · ❌ fail (link bug)

## API
Automated in `backend/src/test/java/smartdesk/ApiTests.java` (run `npm test`). Tester: re-check manually in Postman/curl too.
| # | Case | Steps | Expected | Result |
|---|---|---|---|---|
| A1 | Create ticket | staff: POST /tickets with title + description | 201, OPEN, AI category, unconfirmed | ✅ auto |
| A2 | Create without title | POST /tickets `{ description }` | 400 VALIDATION_ERROR | ✅ auto |
| A3 | List tickets | GET /tickets | 200, newest first | ✅ auto |
| A4 | Valid transition | assigned IT support: OPEN → IN_PROGRESS → COMPLETED | 200 | ✅ auto |
| A5 | Invalid transition | PATCH OPEN → COMPLETED | 400 INVALID_TRANSITION | ✅ auto |
| A6 | Completed is final | PATCH COMPLETED → OPEN | 400 INVALID_TRANSITION | ✅ auto |
| A7 | Assign | manager: PATCH `{ assigneeId: "u1" }` | 200, assignee set | ✅ auto |
| A8 | Unknown ticket | GET /tickets/does-not-exist | 404 NOT_FOUND | ✅ auto |
| A10 | AI preview | staff: POST /tickets/classify | 200, type returned, no ticket saved; manager → 403 | ✅ auto |
| A9 | AI fallback | force classifier error, POST /tickets | 201, UNCATEGORIZED, manager can set category | ✅ auto |

## Roles and permissions
Automated in `backend/src/test/java/smartdesk/AuthTests.java` and `ApiTests.java`.

| # | Case | Expected | Result |
|---|---|---|---|
| P1 | Staff lists tickets | only own; manager and IT support see all | ✅ auto |
| P2 | Staff opens someone else's ticket | 403 FORBIDDEN | ✅ auto |
| P4 | Staff changes status, category or assignee | 403 | ✅ auto |
| P5 | Manager or IT support creates a ticket | 403 | ✅ auto |
| M1–M3 | Manager confirms or changes the category | saved; AI result kept; bad value → 400 | ✅ auto |
| M4 | Manager changes status or replies | 403 | ✅ auto |
| M7 | Manager changes the category after the ticket is In Progress | 400, category unchanged; assigning still works | ✅ auto |
| M5 | Manager or IT support edits a completed ticket | 400 | ✅ auto |
| S1 | IT support works on a ticket not assigned to them | 403 | ✅ auto |
| S2 | IT support assigns or changes category | 403 | ✅ auto |
| R1–R2 | Assigned IT support replies | reporter sees it; empty or too long → 400 | ✅ auto |
| R3–R5 | Reporter replies on own ticket | IT support sees it; other users 403; completed ticket 400 | ✅ auto |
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


## Automated end-to-end tests

Playwright tests in [`e2e/`](../e2e/README.md) cover authentication, every role's permissions, the category and status rules and the full ticket workflow, through the API and the browser.
