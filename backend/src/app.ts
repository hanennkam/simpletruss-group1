import express from 'express';
import cors from 'cors';
import { userRouter } from './routes/user.routes.ts';
import { createTicketRouter } from './routes/ticket.routes.ts';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.ts';
import { createInMemoryTicketRepository, type TicketRepository } from './repositories/ticket.repository.ts';
import { createTicketService } from './services/ticket.service.ts';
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
  const ticketService = createTicketService({
    ticketRepository: deps.ticketRepository ?? createInMemoryTicketRepository(),
    classifier: deps.classifier ?? createClassifierFromEnv(),
    aiTimeoutMs: deps.aiTimeoutMs,
  });
  if (deps.seedDemo) void seedDemoTickets(ticketService);

  const app = express();
  app.use(cors());
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api/users', userRouter);
  app.use('/api/tickets', createTicketRouter(ticketService));

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
