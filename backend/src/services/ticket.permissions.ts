import type { Ticket, User } from '@app/shared';

// Who may do what. Checked in the backend, so hiding buttons in the UI is not the only guard.
//
//            | create | see own | see all | assign / change status
//   STAFF    |   ✓    |    ✓    |         |
//   AGENT    |   ✓    |    ✓    |    ✓    |   ✓
//   ADMIN    |   ✓    |    ✓    |    ✓    |   ✓
export const can = {
  viewAllTickets: (user: User) => user.role === 'AGENT' || user.role === 'ADMIN',
  viewTicket: (user: User, ticket: Ticket) => can.viewAllTickets(user) || ticket.reporter.id === user.id,
  manageTickets: (user: User) => user.role === 'AGENT' || user.role === 'ADMIN',
};
