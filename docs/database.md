# Database design

MySQL 8, database **`smartdesk`**. Created by [`backend/db/schema.sql`](../backend/db/schema.sql), which the backend runs on start (safe to repeat).

## Where it is stored

| | |
|---|---|
| Server | MySQL on `127.0.0.1:3306` |
| Database | `smartdesk` (tests use a separate `smartdesk_test`) |
| Files on disk | MySQL's data folder, on a Homebrew Mac `/opt/homebrew/var/mysql/smartdesk/` |
| Settings | `DB_URL`, `DB_USER`, `DB_PASSWORD` (defaults: local, `root`, no password) |

Look inside: `mysql -u root smartdesk`, then `show tables;` and `select * from ticket;`.

## Diagram

```mermaid
erDiagram
    users ||--o{ ticket : "reports (userid)"
    users |o--o{ ticket : "assigned to (assignee_id)"
    users |o--o{ ticket : "confirmed by (category_confirmed_by)"
    users ||--o{ ticket_reply : writes
    ticket_category ||--o{ ticket : "category now"
    ticket_category ||--o{ ticket : "AI suggested"
    ticket ||--o{ ticket_reply : has

    users {
        int user_id PK
        varchar username
        varchar email UK
        enum role "STAFF, MANAGER, AGENT"
        varchar password_hash
        datetime created_at
    }
    ticket_category {
        int id PK
        varchar category_name UK "BUG, FEATURE, QUESTION, UNCATEGORIZED"
    }
    ticket {
        int ticket_id PK "shown as T-1001"
        int ticketcategory_id FK
        varchar title
        text message
        enum status "OPEN, IN_PROGRESS, COMPLETED"
        int userid FK "reporter"
        int assignee_id FK "nullable"
        int category_confirmed_by FK "nullable"
        int ai_category_id FK
        enum ai_source "ai, fallback"
        datetime created_at
        datetime status_changed_at
        datetime updated_at
    }
    ticket_reply {
        int id PK
        int ticket_id FK
        int author_id FK
        text reply_message
        datetime created_at
    }
```

## From the team's diagram

The design follows the team's ER diagram (User, TicketCategory, Ticket, TicketReply). **Department is left out** (decision: SmartDesk is IT only), so `TicketCategory` has no department link and `User` has no `department_id`.

| Table | In the diagram | Added |
|---|---|---|
| `users` | `userid`, `username` | `email` (login, unique), `role`, `password_hash`, `created_at` |
| `ticket_category` | `id`, `categoryname` | Four fixed rows: Bug, Feature, Question, Uncategorized |
| `ticket` | `ticket_id`, `ticketcategory_id`, `message`, `userid` | `title`, `status`, `assignee_id`, `category_confirmed_by`, `ai_category_id`, `ai_source`, three timestamps |
| `ticket_reply` | `id`, `ticket_id`, `reply_message` | `author_id` (staff and IT Support both reply), `created_at` |

Why the additions:
- **`ai_category_id` and `category_id` are separate.** The AI's answer is never overwritten; the manager's choice goes in `ticketcategory_id`.
- **`category_confirmed_by`** is empty until a manager confirms; it drives "Needs triage".
- **`status_changed_at`** feeds the timeline.
- **`ticket_reply.author_id`** tells staff and IT Support messages apart (through `users.role`).

## Rules the database enforces

- Every link is a foreign key: a ticket cannot point at a user or category that does not exist (tested).
- `email` is unique, `status` and `role` only accept their listed values.
- Deleting a ticket deletes its replies.

Rules that stay in the Java service (not in SQL): who may do what, the status order, locked completed tickets, and message length.

## How the app uses it

`JdbcUserRepository` and `JdbcTicketRepository` implement the same interfaces as the in-memory versions, so the service and the API did not change. A ticket is read with joins, so the API still returns it with its reporter, assignee and replies inside. IDs in the API are text: ticket `1004` is `"T-1004"`, user `6` is `"6"`.

`npm run demo` deletes all tickets and replies, then loads the sample tickets. `npm run dev` keeps what is in the database.
