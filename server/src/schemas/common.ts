import { z } from 'zod';

/** Tolerates small differences between the sender's clock and ours. */
const CLOCK_SKEW_MS = 5 * 60_000;

export const objectId = z.string().regex(/^[0-9a-f]{24}$/i, 'Must be a valid id.');
export const idParams = z.object({ id: objectId });

export const requiredText = (max: number) =>
  z
    .string({ error: 'This field is required.' })
    .trim()
    .min(1, 'This field is required.')
    .max(max, `Must be ${max} characters or fewer.`);

export const serviceName = requiredText(60).regex(
  /^[a-z0-9]+(-[a-z0-9]+)*$/,
  'Use lowercase letters, numbers and single hyphens, like "payments-api".',
);

/** Accepts "owner/name" or the address of the repository's page, and keeps "owner/name". */
export const repository = z
  .string()
  .trim()
  .transform((value) => value.replace(/^https:\/\/github\.com\//, '').replace(/(\.git)?\/?$/, ''))
  .pipe(
    z
      .string()
      .max(140)
      .regex(/^[a-z0-9-]+\/(?!\.\.?$)[\w.-]+$/i, 'Use the form owner/name, like "facebook/react".'),
  );

export const webAddress = z
  .url({ protocol: /^https?$/, error: 'Use a full web address, like "https://example.com".' })
  .max(300, 'Must be 300 characters or fewer.');

export const pastDate = z.iso
  .datetime({ offset: true, error: 'Must be a date and time in ISO 8601 format.' })
  .transform((value) => new Date(value))
  .refine((date) => date.getTime() <= Date.now() + CLOCK_SKEW_MS, 'Cannot be in the future.');
