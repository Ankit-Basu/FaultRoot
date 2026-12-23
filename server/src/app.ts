import compression from 'compression';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { errorHandler, unknownRoute } from './http/errorHandler.js';
import { limitWrites } from './http/limitWrites.js';
import { routes } from './http/routes.js';
import { serveClient } from './http/serveClient.js';

export interface AppOptions {
  clientOrigin: string;
  /** The folder of the built frontend. Without it, only the API is served. */
  clientFolder?: string;
  /** How often one visitor can write. Without it, there is no limit. */
  writesPerMinute?: number;
  /** How many proxies sit in front of the app, so it can tell visitors apart. */
  trustedProxies?: number;
}

/** Builds the app without starting it, so tests can call it without opening a port. */
export function createApp(options: AppOptions) {
  const app = express();
  app.set('trust proxy', options.trustedProxies ?? 0);
  // Every address in the page is relative, and forcing https would break it on a plain http host.
  app.use(helmet({ contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } } }));
  app.use(compression());
  app.use(cors({ origin: options.clientOrigin }));
  if (options.writesPerMinute) app.use('/api', limitWrites(options.writesPerMinute));
  app.use(express.json({ limit: '50kb' }));
  app.use('/api', routes, unknownRoute);
  if (options.clientFolder) app.use(serveClient(options.clientFolder));
  app.use(unknownRoute);
  app.use(errorHandler);
  return app;
}
