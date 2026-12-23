import { z } from 'zod';

const environment = z.object({
  PORT: z.coerce.number().int().default(4000),
  MONGODB_URI: z.string().min(1).default('mongodb://127.0.0.1:27017/faultroot'),
  CLIENT_ORIGIN: z.url().default('http://localhost:5173'),
  /** For a public demo: limits how often each visitor can write, and shows a notice. */
  DEMO_MODE: z.stringbool().default(false),
  TRUSTED_PROXIES: z.coerce.number().int().min(0).default(0),
});

/** Read once at startup, so a bad setting stops the server with a clear message. */
export const config = environment.parse(process.env);
