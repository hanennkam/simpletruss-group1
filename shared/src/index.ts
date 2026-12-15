// Shared types used by BOTH backend and frontend.
// DRAFT — must match docs/api-contract.md. Change the contract first, then this file.

export type TicketStatus = 'OPEN' | 'IN_PROGRESS' | 'COMPLETED';

// BUG = something is broken · FEATURE = a request for something new (software, access, equipment)
// QUESTION = how-to / information · UNCATEGORIZED = AI failed, fallback used
export type TicketType = 'BUG' | 'FEATURE' | 'QUESTION' | 'UNCATEGORIZED';

// STAFF = any employee (reports issues, sees own tickets)
// AGENT = IT support (sees all tickets, assigns, changes status)
// ADMIN = IT manager (everything AGENT can do)
export type Role = 'STAFF' | 'AGENT' | 'ADMIN';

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

export interface Ticket {
  id: string;
  title: string;
  description: string;
  status: TicketStatus;
  /** Who reported the ticket (the logged-in user who created it). */
  reporter: User;
  /** IT support member working on it (role AGENT). */
  assignee: User | null;
  aiResult: AiResult | null;
  createdAt: string; // ISO date
  updatedAt: string; // ISO date
}

// ----- Request DTOs -----
export interface CreateTicketRequest {
  title: string;
  description: string;
  assigneeId?: string;
}

export interface UpdateTicketRequest {
  status?: TicketStatus;
  assigneeId?: string | null;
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
