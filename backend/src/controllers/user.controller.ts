import type { Request, Response } from 'express';
import { userService } from '../services/user.service.ts';

// Controller = HTTP only: read request, call service, send response.
export const userController = {
  list(_req: Request, res: Response) {
    res.json(userService.listUsers());
  },
};
