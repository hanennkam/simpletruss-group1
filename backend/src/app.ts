import express from 'express';
import cors from 'cors';
import { createUserRouter } from './routes/user.routes.ts';
import { createTicketRouter } from './routes/ticket.routes.ts';
import { createAuthRouter } from './routes/auth.routes.ts';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.ts';
import { createInMemoryTicketRepository, type TicketRepository } from './repositories/ticket.repository.ts';
import { createInMemoryUserRepository } from './repositories/user.repository.ts';
import { createTicketService } from './services/ticket.service.ts';
import { createUserService } from './services/user.service.ts';
import { createAuthService } from './auth/auth.service.ts';
import { createSessionStore } from './auth/session.store.ts';
import { requireAuth } from './auth/auth.middleware.ts';
import { type AiClassifier, createClassifierFromEnv } from './ai/index.ts';
import { seedDemoTickets } from './data/demoTickets.ts';

export interface AppDeps {
  classifier?: AiClassifier;
  ticketRepository?: TicketRepository;
  aiTimeoutMs?: number;
  /** Load sample tickets (demo only). */
  seedDemo?: boolean;
}

// Dependencies are passed in, so tests can swap the AI classifier or storage.
export function createApp(deps: AppDeps = {}) {
  const userRepository = createInMemoryUserRepository();
  const authService = createAuthService({ users: userRepository, sessions: createSessionStore() });
  const userService = createUserService(userRepository);
  const ticketService = createTicketService({
    ticketRepository: deps.ticketRepository ?? createInMemoryTicketRepository(),
    userRepository,
    classifier: deps.classifier ?? createClassifierFromEnv(),
    aiTimeoutMs: deps.aiTimeoutMs,
  });
  if (deps.seedDemo) void seedDemoTickets(ticketService, userRepository);

  const app = express();
  app.use(cors());
  app.use(express.json());

  // Public
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });
  app.use('/api/auth', createAuthRouter(authService));

  // Logged-in users only
  const auth = requireAuth(authService);
  app.use('/api/users', auth, createUserRouter(userService));
  app.use('/api/tickets', auth, createTicketRouter(ticketService));

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
