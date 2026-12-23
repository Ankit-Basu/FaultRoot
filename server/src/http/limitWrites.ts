import { rateLimit } from 'express-rate-limit';
import { HttpError } from './errors.js';

/** Stops one visitor from filling a public demo with data. Reading is never limited. */
export const limitWrites = (perMinute: number) =>
  rateLimit({
    windowMs: 60_000,
    limit: perMinute,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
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
