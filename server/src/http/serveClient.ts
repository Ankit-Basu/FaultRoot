import { join } from 'node:path';
import express, { Router } from 'express';
import { unknownRoute } from './errorHandler.js';

/** Serves the built frontend, so one server can host the whole app. */
export function serveClient(folder: string): Router {
  const router = Router();
  // The names of built files change with their content, so browsers can keep them for good.
  router.use(
    '/assets',
    express.static(join(folder, 'assets'), { immutable: true, maxAge: '1y' }),
    unknownRoute,
  );
  router.use(express.static(folder));
  // React Router works out which page an address means, so they all get the same file.
  router.get('/{*address}', (_req, res) => res.sendFile(join(folder, 'index.html')));
  return router;
}
