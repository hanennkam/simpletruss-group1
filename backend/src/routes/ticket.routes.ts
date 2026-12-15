import { Router } from 'express';
import { createTicketController } from '../controllers/ticket.controller.ts';
import type { TicketService } from '../services/ticket.service.ts';

// Endpoints follow docs/api-contract.md
export function createTicketRouter(service: TicketService) {
  const controller = createTicketController(service);
  const router = Router();
  router.get('/', controller.list);
  router.get('/:id', controller.getById);
  router.post('/', controller.create);
  router.patch('/:id', controller.update);
  return router;
}
