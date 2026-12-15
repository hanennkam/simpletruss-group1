import type { Request, Response } from 'express';
import type { TicketService } from '../services/ticket.service.ts';
import { currentUser } from '../auth/auth.middleware.ts';

// Controller = HTTP only: read request + logged-in user, call service, send response.
// Errors thrown by the service (AppError) are turned into JSON by the error handler.
export function createTicketController(service: TicketService) {
  return {
    list(_req: Request, res: Response) {
      res.json(service.listTickets(currentUser(res)));
    },
    getById(req: Request<{ id: string }>, res: Response) {
      res.json(service.getTicket(req.params.id, currentUser(res)));
    },
    async create(req: Request, res: Response) {
      const ticket = await service.createTicket(req.body ?? {}, currentUser(res));
      res.status(201).json(ticket);
    },
    update(req: Request<{ id: string }>, res: Response) {
      res.json(service.updateTicket(req.params.id, req.body ?? {}, currentUser(res)));
    },
  };
}
