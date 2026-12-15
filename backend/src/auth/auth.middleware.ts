import type { NextFunction, Request, Response } from 'express';
import type { Role, User } from '@app/shared';
import { AppError } from '../middleware/errorHandler.ts';
import type { AuthService } from './auth.service.ts';

export function bearerToken(req: Request): string | undefined {
  const header = req.headers.authorization;
  return header?.startsWith('Bearer ') ? header.slice(7) : undefined;
}

/** Rejects the request with 401 unless it carries a valid session token. */
export function requireAuth(auth: AuthService) {
  return (req: Request, res: Response, next: NextFunction) => {
    res.locals.user = auth.authenticate(bearerToken(req));
    next();
  };
}

/** Rejects with 403 unless the logged-in user has one of the roles. */
export function requireRole(...roles: Role[]) {
  return (_req: Request, res: Response, next: NextFunction) => {
    if (!roles.includes(currentUser(res).role)) {
      throw new AppError(403, 'FORBIDDEN', 'You do not have permission to do this');
    }
    next();
  };
}

/** The logged-in user, set by requireAuth. */
export function currentUser(res: Response): User {
  const user = res.locals.user as User | undefined;
  if (!user) throw new AppError(401, 'UNAUTHORIZED', 'Please log in');
  return user;
}
