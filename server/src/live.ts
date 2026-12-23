import { checkAllServices } from './operations/checks.js';
import { importCommits } from './operations/commits.js';

const MINUTE = 60_000;

/** Keeps commits and health checks up to date until the returned function is called. */
export function startLiveUpdates(): () => void {
  const stops = [
    repeat(10 * MINUTE, async () => {
      const { problems } = await importCommits();
      for (const problem of problems) console.warn(problem);
    }),
    repeat(MINUTE, checkAllServices),
  ];
  return () => stops.forEach((stop) => stop());
}

/** Runs a job now and then again and again, waiting for each run to end so they never overlap. */
export function repeat(everyMs: number, job: () => Promise<void>): () => void {
  let timer: NodeJS.Timeout | undefined;
  let isStopped = false;
  const run = async () => {
    try {
      await job();
    } catch (error) {
      console.error(error);
    }
    if (!isStopped) timer = setTimeout(() => void run(), everyMs);
  };
  void run();
  return () => {
    isStopped = true;
    clearTimeout(timer);
  };
}
