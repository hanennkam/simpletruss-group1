import type { AiResult, CreateReplyRequest, CreateTicketRequest, Ticket, UpdateTicketRequest } from '@app/shared';
import { apiRequest } from './client.ts';

// Matches docs/api-contract.md.
export const ticketsApi = {
  list: () => apiRequest<Ticket[]>('/tickets'),
  get: (id: string) => apiRequest<Ticket>(`/tickets/${id}`),
  create: (body: CreateTicketRequest) =>
    apiRequest<Ticket>('/tickets', { method: 'POST', body: JSON.stringify(body) }),
  classify: (body: CreateTicketRequest) =>
    apiRequest<AiResult>('/tickets/classify', { method: 'POST', body: JSON.stringify(body) }),
  reply: (id: string, body: CreateReplyRequest) =>
    apiRequest<Ticket>(`/tickets/${id}/replies`, { method: 'POST', body: JSON.stringify(body) }),
  update: (id: string, body: UpdateTicketRequest) =>
    apiRequest<Ticket>(`/tickets/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
};
