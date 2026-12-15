import { Router } from 'express';
import type { UserService } from '../services/user.service.ts';
import { createUserController } from '../controllers/user.controller.ts';
import { requireRole } from '../auth/auth.middleware.ts';

// Mounted behind requireAuth. Only IT support/admin need the assignee list.
export function createUserRouter(service: UserService) {
  const c = createUserController(service);
  const router = Router();
  router.get('/', requireRole('AGENT', 'ADMIN'), c.list);
  return router;
}
