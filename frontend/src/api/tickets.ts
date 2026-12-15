import type { CreateTicketRequest, Ticket, UpdateTicketRequest } from '@app/shared';
import { apiRequest } from './client.ts';

// Matches docs/api-contract.md. Until the backend is ready, return mock data here instead.
export const ticketsApi = {
  list: () => apiRequest<Ticket[]>('/tickets'),
  get: (id: string) => apiRequest<Ticket>(`/tickets/${id}`),
  create: (body: CreateTicketRequest) =>
    apiRequest<Ticket>('/tickets', { method: 'POST', body: JSON.stringify(body) }),
  update: (id: string, body: UpdateTicketRequest) =>
    apiRequest<Ticket>(`/tickets/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
};
