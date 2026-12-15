import { Router } from 'express';
import type { AuthService } from '../auth/auth.service.ts';
import { requireAuth } from '../auth/auth.middleware.ts';
import { createAuthController } from '../controllers/auth.controller.ts';

export function createAuthRouter(auth: AuthService) {
  const c = createAuthController(auth);
  const router = Router();
  router.post('/login', c.login);
  router.post('/register', c.register);
  router.get('/me', requireAuth(auth), c.me);
  router.post('/logout', requireAuth(auth), c.logout);
  return router;
}
