import type { TicketStatus } from '@app/shared';

export const TICKET_STATUSES: TicketStatus[] = ['OPEN', 'IN_PROGRESS', 'COMPLETED'];

// Business rule: status moves one step at a time. COMPLETED is final.
//   OPEN -> IN_PROGRESS -> COMPLETED, and IN_PROGRESS -> OPEN (reopen)
export const ALLOWED_TRANSITIONS: Record<TicketStatus, TicketStatus[]> = {
  OPEN: ['IN_PROGRESS'],
  IN_PROGRESS: ['COMPLETED', 'OPEN'],
  COMPLETED: [],
};

export function isValidStatus(value: unknown): value is TicketStatus {
  return typeof value === 'string' && (TICKET_STATUSES as string[]).includes(value);
}

export function canTransition(from: TicketStatus, to: TicketStatus): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}

export const TITLE_MAX_LENGTH = 100;
export const DESCRIPTION_MAX_LENGTH = 5000;
