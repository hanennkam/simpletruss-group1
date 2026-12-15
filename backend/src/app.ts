import express from 'express';
import cors from 'cors';
import { userRouter } from './routes/user.routes.ts';
import { ticketRouter } from './routes/ticket.routes.ts';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.ts';

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api/users', userRouter);
  app.use('/api/tickets', ticketRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
