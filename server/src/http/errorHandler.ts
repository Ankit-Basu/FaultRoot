import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { HttpError, notFound } from './errors.js';

export const unknownRoute: RequestHandler = (req) => {
  throw notFound(`Route ${req.method} ${req.path}`);
};

/** Turns every failure into `{ error: { code, message, details? } }`. */
export const errorHandler: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) return next(error);

  if (error instanceof ZodError) {
    const details = error.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
    res.status(400).json({
      error: { code: 'VALIDATION_ERROR', message: 'Some fields are not valid.', details },
    });
    return;
  }

  if (error instanceof HttpError) {
    res.status(error.status).json({ error: { code: error.code, message: error.message } });
    return;
  }

  if (error?.type === 'entity.parse.failed') {
    res
      .status(400)
      .json({ error: { code: 'INVALID_JSON', message: 'The request body is not valid JSON.' } });
    return;
  }

  if (error?.type === 'entity.too.large') {
    res
      .status(413)
      .json({ error: { code: 'TOO_LARGE', message: 'The request body is too large.' } });
    return;
  }

  console.error(error);
  res
    .status(500)
    .json({ error: { code: 'INTERNAL', message: 'Something went wrong on the server.' } });
};
