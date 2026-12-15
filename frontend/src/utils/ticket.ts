import type { Ticket, User } from '@app/shared';

// UI mirror of TicketPermissions.java: the backend is what actually enforces these.

export const canTriage = (user: User) => user.role === 'MANAGER';

export const canWorkOn = (user: User, ticket: Ticket) => user.role === 'AGENT' && ticket.assignee?.id === user.id;

/** Open work the manager still has to do: confirm the category or assign someone. */
export const needsTriage = (ticket: Ticket) =>
  ticket.status !== 'COMPLETED' && (!ticket.categoryConfirmedBy || !ticket.assignee);

export const categoryMark = (ticket: Ticket) =>
  ticket.categoryConfirmedBy ? 'confirmed' : ticket.aiResult.source === 'ai' ? 'ai' : undefined;

/** Reply: the reporter, or the assigned IT support member (mirrors TicketPermissions.canReply). */
export const canReply = (user: User, ticket: Ticket) =>
  (user.role === 'STAFF' && ticket.reporter.id === user.id) || canWorkOn(user, ticket);
