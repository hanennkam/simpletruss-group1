import type { Request, Response } from 'express';
import type { AuthService } from '../auth/auth.service.ts';
import { bearerToken, currentUser } from '../auth/auth.middleware.ts';

export function createAuthController(auth: AuthService) {
  return {
    login(req: Request, res: Response) {
      res.json(auth.login(req.body ?? {}));
    },
    register(req: Request, res: Response) {
      res.status(201).json(auth.register(req.body ?? {}));
    },
    me(_req: Request, res: Response) {
      res.json(currentUser(res));
    },
    logout(req: Request, res: Response) {
      const token = bearerToken(req);
      if (token) auth.logout(token);
      res.status(204).end();
    },
  };
}
