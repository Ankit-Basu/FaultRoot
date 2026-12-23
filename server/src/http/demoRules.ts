import { Router } from 'express';
import { HttpError } from './errors.js';

/** On a public demo, visitors must not choose which addresses the server contacts, or how often. */
export const demoRules = Router();

const refuse = () => {
  throw new HttpError(403, 'NOT_IN_DEMO', 'This is turned off in the public demo.');
};

demoRules.post('/changes/import', refuse);
demoRules.use('/services', (req, _res, next) => {
  const { repository, address } = req.body ?? {};
  if (repository !== undefined || address !== undefined) refuse();
  next();
});
