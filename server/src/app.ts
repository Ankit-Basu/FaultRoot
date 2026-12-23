import compression from 'compression';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { demoRules } from './http/demoRules.js';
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
  /** The header that holds the visitor's address, if a proxy in front of the app always sets it. */
  visitorAddressHeader?: string | undefined;
  /** Stops visitors from choosing which addresses the server contacts. */
  isPublicDemo?: boolean;
}

/** Builds the app without starting it, so tests can call it without opening a port. */
export function createApp(options: AppOptions) {
  const app = express();
  // Every address in the page is relative, and forcing https would break it on a plain http host.
  app.use(helmet({ contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } } }));
  app.use(compression());
  app.use(cors({ origin: options.clientOrigin }));
  if (options.writesPerMinute) {
    app.use('/api', limitWrites(options.writesPerMinute, options.visitorAddressHeader));
  }
  app.use(express.json({ limit: '50kb' }));
  if (options.isPublicDemo) app.use('/api', demoRules);
  app.use('/api', routes, unknownRoute);
  if (options.clientFolder) app.use(serveClient(options.clientFolder));
  app.use(unknownRoute);
  app.use(errorHandler);
  return app;
}
