import type { CreateTicketRequest, Ticket, UpdateTicketRequest, User } from '@app/shared';
import { AppError } from '../middleware/errorHandler.ts';
import type { TicketRepository } from '../repositories/ticket.repository.ts';
import { userRepository as defaultUserRepository } from '../repositories/user.repository.ts';
import { type AiClassifier, DEFAULT_AI_TIMEOUT_MS, safeClassify } from '../ai/index.ts';
import {
  canTransition,
  DESCRIPTION_MAX_LENGTH,
  isValidStatus,
  TICKET_STATUSES,
  TITLE_MAX_LENGTH,
} from './ticket.rules.ts';

interface Deps {
  ticketRepository: TicketRepository;
  classifier: AiClassifier;
  userRepository?: { findById(id: string): User | undefined };
  aiTimeoutMs?: number;
}

const validation = (message: string) => new AppError(400, 'VALIDATION_ERROR', message);

// Service = business logic. Controllers call this; it never touches HTTP.
export function createTicketService({
  ticketRepository,
  classifier,
  userRepository = defaultUserRepository,
  aiTimeoutMs = DEFAULT_AI_TIMEOUT_MS,
}: Deps) {
  function findUser(assigneeId: unknown): User {
    if (typeof assigneeId !== 'string') throw validation('assigneeId must be a string');
    const user = userRepository.findById(assigneeId);
    if (!user) throw validation(`Unknown assigneeId: ${assigneeId}`);
    return user;
  }

  function requireText(value: unknown, field: string, max: number): string {
    if (typeof value !== 'string' || value.trim() === '') throw validation(`${field} is required`);
    const trimmed = value.trim();
    if (trimmed.length > max) throw validation(`${field} must be at most ${max} characters`);
    return trimmed;
  }

  function getTicket(id: string): Ticket {
    const ticket = ticketRepository.findById(id);
    if (!ticket) throw new AppError(404, 'NOT_FOUND', `Ticket ${id} not found`);
    return ticket;
  }

  return {
    listTickets(): Ticket[] {
      return ticketRepository.findAll();
    },

    getTicket,

    async createTicket(input: Partial<CreateTicketRequest>): Promise<Ticket> {
      const title = requireText(input.title, 'title', TITLE_MAX_LENGTH);
      const description = requireText(input.description, 'description', DESCRIPTION_MAX_LENGTH);
      const assignee = input.assigneeId == null ? null : findUser(input.assigneeId);

      // AI never blocks creation: safeClassify returns a fallback on error/timeout.
      const aiResult = await safeClassify(classifier, { title, description }, aiTimeoutMs);

      const now = new Date().toISOString();
      return ticketRepository.save({
        id: ticketRepository.nextId(),
        title,
        description,
        status: 'OPEN',
        assignee,
        aiResult,
        createdAt: now,
        updatedAt: now,
      });
    },

    updateTicket(id: string, input: Partial<UpdateTicketRequest>): Ticket {
      const ticket = getTicket(id);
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
        updated.assignee = input.assigneeId === null ? null : findUser(input.assigneeId);
      }

      updated.updatedAt = new Date().toISOString();
      return ticketRepository.save(updated);
    },
  };
}

export type TicketService = ReturnType<typeof createTicketService>;
