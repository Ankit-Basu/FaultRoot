import { z } from 'zod';

const environment = z.object({
  PORT: z.coerce.number().int().default(4000),
  MONGODB_URI: z.string().min(1).default('mongodb://127.0.0.1:27017/faultroot'),
  CLIENT_ORIGIN: z.url().default('http://localhost:5173'),
  /** For a public demo: limits how often each visitor can write, and what they can link. */
  DEMO_MODE: z.stringbool().default(false),
  /** Only set this if a proxy always writes this header. Otherwise visitors could forge it. */
  VISITOR_ADDRESS_HEADER: z.string().optional(),
  /** Raises GitHub's limit from 60 requests an hour to 5,000. It needs no permissions. */
  GITHUB_TOKEN: z.string().optional(),
});

/** Read once at startup, so a bad setting stops the server with a clear message. */
export const config = environment.parse(process.env);
