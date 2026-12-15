import type { CreateTicketRequest, Ticket, UpdateTicketRequest, User } from '@app/shared';
import { AppError } from '../middleware/errorHandler.ts';
import type { TicketRepository } from '../repositories/ticket.repository.ts';
import { toPublicUser, type UserRepository } from '../repositories/user.repository.ts';
import { type AiClassifier, DEFAULT_AI_TIMEOUT_MS, safeClassify } from '../ai/index.ts';
import { can } from './ticket.permissions.ts';
import {
  canTransition,
  DESCRIPTION_MAX_LENGTH,
  isValidStatus,
  TICKET_STATUSES,
  TITLE_MAX_LENGTH,
} from './ticket.rules.ts';

interface Deps {
  ticketRepository: TicketRepository;
  userRepository: UserRepository;
  classifier: AiClassifier;
  aiTimeoutMs?: number;
}

const validation = (message: string) => new AppError(400, 'VALIDATION_ERROR', message);
const forbidden = (message: string) => new AppError(403, 'FORBIDDEN', message);

// Service = business logic + permissions. Every method takes the logged-in user (actor).
// It never touches HTTP.
export function createTicketService({
  ticketRepository,
  userRepository,
  classifier,
  aiTimeoutMs = DEFAULT_AI_TIMEOUT_MS,
}: Deps) {
  /** Only IT support (role AGENT) can be assigned tickets. */
  function findAssignee(assigneeId: unknown): User {
    if (typeof assigneeId !== 'string') throw validation('assigneeId must be a string');
    const user = userRepository.findById(assigneeId);
    if (!user) throw validation(`Unknown assigneeId: ${assigneeId}`);
    if (user.role !== 'AGENT') throw validation(`${user.name} is not in the IT support team`);
    return toPublicUser(user);
  }

  function requireText(value: unknown, field: string, max: number): string {
    if (typeof value !== 'string' || value.trim() === '') throw validation(`${field} is required`);
    const trimmed = value.trim();
    if (trimmed.length > max) throw validation(`${field} must be at most ${max} characters`);
    return trimmed;
  }

  function getTicket(id: string, actor: User): Ticket {
    const ticket = ticketRepository.findById(id);
    if (!ticket) throw new AppError(404, 'NOT_FOUND', `Ticket ${id} not found`);
    if (!can.viewTicket(actor, ticket)) throw forbidden('You can only view tickets you reported');
    return ticket;
  }

  return {
    /** IT support/admin see every ticket; staff see only the ones they reported. */
    listTickets(actor: User): Ticket[] {
      const all = ticketRepository.findAll();
      return can.viewAllTickets(actor) ? all : all.filter((t) => t.reporter.id === actor.id);
    },

    getTicket,

    async createTicket(input: Partial<CreateTicketRequest>, actor: User): Promise<Ticket> {
      const title = requireText(input.title, 'title', TITLE_MAX_LENGTH);
      const description = requireText(input.description, 'description', DESCRIPTION_MAX_LENGTH);
      let assignee: User | null = null;
      if (input.assigneeId != null) {
        if (!can.manageTickets(actor)) throw forbidden('Only IT support can assign tickets');
        assignee = findAssignee(input.assigneeId);
      }

      // AI never blocks creation: safeClassify returns a fallback on error/timeout.
      const aiResult = await safeClassify(classifier, { title, description }, aiTimeoutMs);

      const now = new Date().toISOString();
      return ticketRepository.save({
        id: ticketRepository.nextId(),
        title,
        description,
        status: 'OPEN',
        reporter: actor,
        assignee,
        aiResult,
        createdAt: now,
        updatedAt: now,
      });
    },

    updateTicket(id: string, input: Partial<UpdateTicketRequest>, actor: User): Ticket {
      const ticket = getTicket(id, actor);
      if (!can.manageTickets(actor)) throw forbidden('Only IT support can update tickets');

      const hasStatus = input.status !== undefined;
      const hasAssignee = input.assigneeId !== undefined;
      if (!hasStatus && !hasAssignee) throw validation('Provide status and/or assigneeId');

      const updated: Ticket = { ...ticket };

      if (hasStatus) {
        if (!isValidStatus(input.status)) {
          throw validation(`status must be one of ${TICKET_STATUSES.join(', ')}`);
        }
        if (!canTransition(ticket.status, input.status)) {
          throw new AppError(400, 'INVALID_TRANSITION', `Cannot move ticket from ${ticket.status} to ${input.status}`);
        }
        updated.status = input.status;
      }

      if (hasAssignee) {
        updated.assignee = input.assigneeId === null ? null : findAssignee(input.assigneeId);
      }

      updated.updatedAt = new Date().toISOString();
      return ticketRepository.save(updated);
    },
  };
}

export type TicketService = ReturnType<typeof createTicketService>;
