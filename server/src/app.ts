import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { errorHandler, unknownRoute } from './http/errorHandler.js';
import { routes } from './http/routes.js';

/** Builds the app without starting it, so tests can call it without opening a port. */
export function createApp({ clientOrigin }: { clientOrigin: string }) {
  const app = express();
  app.use(helmet());
  app.use(cors({ origin: clientOrigin }));
  app.use(express.json({ limit: '50kb' }));
  app.use('/api', routes);
  app.use(unknownRoute);
  app.use(errorHandler);
  return app;
}
