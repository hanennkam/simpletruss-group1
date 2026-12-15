// Shared types used by BOTH backend and frontend.
// DRAFT — must match docs/api-contract.md. Change the contract first, then this file.

export type TicketStatus = 'OPEN' | 'IN_PROGRESS' | 'COMPLETED';

export type TicketType = 'BUG' | 'FEATURE' | 'QUESTION' | 'UNCATEGORIZED';

export type Department = 'IT' | 'HR' | 'FINANCE' | 'FACILITIES';

export interface User {
  id: string;
  name: string;
  department: Department;
}

export interface AiResult {
  type: TicketType;
  department: Department | null;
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
