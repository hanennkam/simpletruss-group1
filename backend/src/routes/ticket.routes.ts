import { Router } from 'express';
import { ticketController } from '../controllers/ticket.controller.ts';

// Endpoints follow docs/api-contract.md
export const ticketRouter = Router();
ticketRouter.get('/', ticketController.list);
ticketRouter.get('/:id', ticketController.getById);
ticketRouter.post('/', ticketController.create);
ticketRouter.patch('/:id', ticketController.update);
