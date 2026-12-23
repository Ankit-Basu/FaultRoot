import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { repeat } from '../src/live.js';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

it('waits for a slow run to end before starting the next', async () => {
  let running = 0;
  let mostAtOnce = 0;
  const job = vi.fn(async () => {
    mostAtOnce = Math.max(mostAtOnce, ++running);
    await new Promise((resolve) => setTimeout(resolve, 5_000));
    running--;
  });

  const stop = repeat(1_000, job);
  await vi.advanceTimersByTimeAsync(17_500);
  stop();

  expect(job).toHaveBeenCalledTimes(3);
  expect(mostAtOnce).toBe(1);
});

it('carries on after a run fails, until it is stopped', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const job = vi.fn().mockRejectedValue(new Error('no connection'));

  const stop = repeat(1_000, job);
  await vi.advanceTimersByTimeAsync(2_500);
  expect(job).toHaveBeenCalledTimes(3);

  stop();
  await vi.advanceTimersByTimeAsync(5_000);
  expect(job).toHaveBeenCalledTimes(3);
});
