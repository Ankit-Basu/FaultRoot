/**
 * The numbers behind the ranking. They are starting judgements, not values learned from data;
 * the "first suspect was right" metric exists to show whether they hold up.
 */

export const changeTypes = [
  'deploy',
  'config',
  'migration',
  'infrastructure',
  'feature_flag',
] as const;
export type ChangeType = (typeof changeTypes)[number];

/** How far back from the start of an incident to look for changes. */
export const LOOKBACK_HOURS = 24;

/** How many dependency hops away a change can be and still count as a suspect. */
export const MAX_DEPTH = 3;

/** Recency points halve every time this many minutes pass. */
export const RECENCY_HALF_LIFE_MINUTES = 60;

/** The most a suspect can earn from each signal. Together with the largest type score, 100. */
export const RECENCY_POINTS = 50;
export const PROXIMITY_POINTS = 35;

/** Harder-to-reverse changes earn more. */
export const TYPE_POINTS: Record<ChangeType, number> = {
  migration: 15,
  infrastructure: 12,
  config: 12,
  deploy: 10,
  feature_flag: 8,
};
