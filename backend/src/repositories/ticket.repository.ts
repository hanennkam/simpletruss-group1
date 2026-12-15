import type { Ticket } from '@app/shared';

// Repository = data access only. In-memory for the MVP; a SQLite version
// would implement the same interface and the service would not change.
export interface TicketRepository {
  findAll(): Ticket[];
  findById(id: string): Ticket | undefined;
  nextId(): string;
  save(ticket: Ticket): Ticket;
}

export function createInMemoryTicketRepository(): TicketRepository {
  const tickets = new Map<string, Ticket>();
  let counter = 1000;

  return {
    findAll() {
      // Newest first
      return [...tickets.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id));
    },
    findById(id) {
      return tickets.get(id);
    },
    nextId() {
      counter += 1;
      return `T-${counter}`;
    },
    save(ticket) {
      tickets.set(ticket.id, ticket);
      return ticket;
    },
  };
}
