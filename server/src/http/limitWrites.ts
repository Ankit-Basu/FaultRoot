import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { HttpError } from './errors.js';

/**
 * Stops one visitor from filling a public demo with data. Reading is never limited.
 *
 * Behind a host's proxies, every request seems to come from a proxy. `addressHeader` names the
 * header in which the host passes on the visitor's own address.
 */
export const limitWrites = (perMinute: number, addressHeader?: string) =>
  rateLimit({
    windowMs: 60_000,
    limit: perMinute,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator: (req) =>
      ipKeyGenerator((addressHeader && req.get(addressHeader)) || (req.ip ?? '')),
    skip: (req) => req.method === 'GET',
    handler: (_req, _res, next) =>
      next(
        new HttpError(
          429,
          'TOO_MANY_REQUESTS',
          'That is a lot of changes in one minute. Wait a moment, then try again.',
        ),
      ),
  });
