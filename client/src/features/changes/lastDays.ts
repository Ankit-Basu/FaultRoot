interface Input<C, I> {
  changes: C[];
  incidents: I[];
}

export interface Day<C, I> extends Input<C, I> {
  /** The local date, such as "2026-12-23". */
  key: string;
  date: Date;
}

export function dayKey(date: string | Date): string {
  const local = new Date(date);
  const twoDigits = (value: number) => String(value).padStart(2, '0');
  return `${local.getFullYear()}-${twoDigits(local.getMonth() + 1)}-${twoDigits(local.getDate())}`;
}

/** Sorts what happened into days, oldest first and ending today. Days with nothing are kept. */
export function lastDays<C extends { occurredAt: string }, I extends { startedAt: string }>(
  count: number,
  { changes, incidents }: Input<C, I>,
  today = new Date(),
): Day<C, I>[] {
  const changesOn = Map.groupBy(changes, ({ occurredAt }) => dayKey(occurredAt));
  const incidentsOn = Map.groupBy(incidents, ({ startedAt }) => dayKey(startedAt));

  return Array.from({ length: count }, (_, i) => {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (count - 1 - i));
    const key = dayKey(date);
    return {
      key,
      date,
      changes: changesOn.get(key) ?? [],
      incidents: incidentsOn.get(key) ?? [],
    };
  });
}
