import type { Request, Response } from 'express';
import type { UserService } from '../services/user.service.ts';

// Controller = HTTP only: read request, call service, send response.
export function createUserController(service: UserService) {
  return {
    list(_req: Request, res: Response) {
      res.json(service.listAssignees());
    },
  };
}
