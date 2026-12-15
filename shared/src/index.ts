// Shared types used by BOTH backend and frontend.
// Must match docs/api-contract.md and the Java records in backend. Change the contract first.

export type TicketStatus = 'OPEN' | 'IN_PROGRESS' | 'COMPLETED';

// BUG = something is broken · FEATURE = a request for something new (software, access, equipment)
// QUESTION = how-to / information · UNCATEGORIZED = AI failed, fallback used
export type TicketType = 'BUG' | 'FEATURE' | 'QUESTION' | 'UNCATEGORIZED';

// STAFF = any employee (reports issues, sees own tickets and replies)
// MANAGER = sees all tickets, confirms or changes the category, assigns IT support
// AGENT = IT support (sees all tickets; replies and changes status on tickets assigned to them)
export type Role = 'STAFF' | 'MANAGER' | 'AGENT';

/** A logged-in person. Never includes the password. */
export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export interface AiResult {
  type: TicketType;
  /** 'ai' = classifier succeeded, 'fallback' = classifier failed, default used */
  source: 'ai' | 'fallback';
}

export interface TicketReply {
  id: string;
  author: User;
  message: string;
  createdAt: string; // ISO date
}

export interface Ticket {
  id: string;
  title: string;
  description: string;
  status: TicketStatus;
  /** Starts as the AI suggestion; a manager can change it. */
  category: TicketType;
  /** The manager who confirmed the category, or null if nobody has yet. */
  categoryConfirmedBy: User | null;
  /** Who reported the ticket (the logged-in user who created it). */
  reporter: User;
  /** IT support member working on it (role AGENT). */
  assignee: User | null;
  aiResult: AiResult;
  /** Messages from IT support, oldest first. */
  replies: TicketReply[];
  createdAt: string; // ISO date
  statusChangedAt: string; // ISO date
  updatedAt: string; // ISO date
}

// ----- Request DTOs -----
export interface CreateTicketRequest {
  title: string;
  description: string;
}

export interface UpdateTicketRequest {
  status?: TicketStatus;
  assigneeId?: string | null;
  category?: Exclude<TicketType, 'UNCATEGORIZED'>;
}

export interface CreateReplyRequest {
  message: string;
}

// ----- Auth -----
export interface LoginRequest {
  email: string;
  password: string;
}

/** Self-registration always creates a STAFF account. */
export interface RegisterRequest {
  name: string;
  email: string;
  password: string;
}

export interface AuthResponse {
  token: string; // send as `Authorization: Bearer <token>`
  user: User;
}

// ----- Error response -----
export interface ApiError {
  error: {
    code: string; // e.g. VALIDATION_ERROR, INVALID_TRANSITION, UNAUTHORIZED, FORBIDDEN, NOT_FOUND, EMAIL_TAKEN, INTERNAL_ERROR
    message: string;
  };
}
