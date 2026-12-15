import type { Request, Response } from 'express';
import { AppError } from '../middleware/errorHandler.ts';

// TODO (Backend A): call ticketService and return the shapes in docs/api-contract.md
export const ticketController = {
  list(_req: Request, _res: Response) {
    throw new AppError(501, 'NOT_IMPLEMENTED', 'GET /api/tickets not implemented yet');
  },
  getById(_req: Request, _res: Response) {
    throw new AppError(501, 'NOT_IMPLEMENTED', 'GET /api/tickets/:id not implemented yet');
  },
  create(_req: Request, _res: Response) {
    throw new AppError(501, 'NOT_IMPLEMENTED', 'POST /api/tickets not implemented yet');
  },
  update(_req: Request, _res: Response) {
    throw new AppError(501, 'NOT_IMPLEMENTED', 'PATCH /api/tickets/:id not implemented yet');
  },
};
