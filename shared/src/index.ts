// Shared types used by BOTH backend and frontend.
// DRAFT — must match docs/api-contract.md. Change the contract first, then this file.

export type TicketStatus = 'OPEN' | 'IN_PROGRESS' | 'COMPLETED';

// BUG = something is broken · FEATURE = a request for something new (software, access, equipment)
// QUESTION = how-to / information · UNCATEGORIZED = AI failed, fallback used
export type TicketType = 'BUG' | 'FEATURE' | 'QUESTION' | 'UNCATEGORIZED';

/** A member of the IT support team (tickets are assigned to them). */
export interface User {
  id: string;
  name: string;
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

// ----- Error response -----
export interface ApiError {
  error: {
    code: string; // e.g. INVALID_TRANSITION, VALIDATION_ERROR, NOT_FOUND, INTERNAL_ERROR
    message: string;
  };
}
