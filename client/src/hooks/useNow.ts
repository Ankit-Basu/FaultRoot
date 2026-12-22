import { useEffect, useState } from 'react';

/** The current time, refreshed every second. Use it in a small component: each tick renders it. */
export function useNow(): number {
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1_000);
    return () => clearInterval(timer);
  }, []);

  return now;
}
