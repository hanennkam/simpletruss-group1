import type { Request, Response } from 'express';
import type { TicketService } from '../services/ticket.service.ts';

// Controller = HTTP only: read request, call service, send response.
// Errors thrown by the service (AppError) are turned into JSON by the error handler.
export function createTicketController(service: TicketService) {
  return {
    list(_req: Request, res: Response) {
      res.json(service.listTickets());
    },
    getById(req: Request<{ id: string }>, res: Response) {
      res.json(service.getTicket(req.params.id));
    },
    async create(req: Request, res: Response) {
      const ticket = await service.createTicket(req.body ?? {});
      res.status(201).json(ticket);
    },
    update(req: Request<{ id: string }>, res: Response) {
      res.json(service.updateTicket(req.params.id, req.body ?? {}));
    },
  };
}
