-- SmartDesk database (MySQL 8+). Safe to run again: every statement is IF NOT EXISTS / INSERT IGNORE.
-- The backend runs this file on start. By hand: mysql -u root smartdesk < backend/db/schema.sql
--
--   users ──< ticket >── ticket_category
--     │          │
--     └──────< ticket_reply      (ticket also points at users 3 times: reporter, assignee, confirmed by)

CREATE TABLE IF NOT EXISTS users (
  user_id       INT AUTO_INCREMENT PRIMARY KEY,
  username      VARCHAR(60)  NOT NULL,
  email         VARCHAR(254) NOT NULL UNIQUE,
  role          ENUM('STAFF', 'MANAGER', 'AGENT') NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  created_at    DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
);

CREATE TABLE IF NOT EXISTS ticket_category (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  category_name VARCHAR(30) NOT NULL UNIQUE
);

INSERT IGNORE INTO ticket_category (id, category_name) VALUES
  (1, 'BUG'), (2, 'FEATURE'), (3, 'QUESTION'), (4, 'UNCATEGORIZED');

CREATE TABLE IF NOT EXISTS ticket (
  ticket_id             INT          PRIMARY KEY,                 -- shown as T-<ticket_id>, from 1001
  ticketcategory_id     INT          NOT NULL,                    -- the category now (the manager can change it)
  title                 VARCHAR(100) NOT NULL,
  message               TEXT         NOT NULL,                    -- the description
  status                ENUM('OPEN', 'IN_PROGRESS', 'COMPLETED') NOT NULL DEFAULT 'OPEN',
  userid                INT          NOT NULL,                    -- the reporter
  assignee_id           INT          NULL,                        -- IT Support, NULL = unassigned
  category_confirmed_by INT          NULL,                        -- the manager, NULL = not confirmed yet
  ai_category_id        INT          NOT NULL,                    -- what the AI said, never changed
  ai_source             ENUM('ai', 'fallback') NOT NULL,
  created_at            DATETIME(3)  NOT NULL,
  status_changed_at     DATETIME(3)  NOT NULL,
  updated_at            DATETIME(3)  NOT NULL,
  CONSTRAINT fk_ticket_category  FOREIGN KEY (ticketcategory_id)     REFERENCES ticket_category (id),
  CONSTRAINT fk_ticket_ai        FOREIGN KEY (ai_category_id)        REFERENCES ticket_category (id),
  CONSTRAINT fk_ticket_reporter  FOREIGN KEY (userid)                REFERENCES users (user_id),
  CONSTRAINT fk_ticket_assignee  FOREIGN KEY (assignee_id)           REFERENCES users (user_id),
  CONSTRAINT fk_ticket_confirmed FOREIGN KEY (category_confirmed_by) REFERENCES users (user_id),
  INDEX idx_ticket_reporter (userid),
  INDEX idx_ticket_assignee (assignee_id),
  INDEX idx_ticket_status (status)
);

CREATE TABLE IF NOT EXISTS ticket_reply (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  ticket_id     INT         NOT NULL,
  author_id     INT         NOT NULL,                             -- the reporter or the assigned IT Support
  reply_message TEXT        NOT NULL,
  created_at    DATETIME(3) NOT NULL,
  CONSTRAINT fk_reply_ticket FOREIGN KEY (ticket_id) REFERENCES ticket (ticket_id) ON DELETE CASCADE,
  CONSTRAINT fk_reply_author FOREIGN KEY (author_id) REFERENCES users (user_id),
  INDEX idx_reply_ticket (ticket_id)
);
