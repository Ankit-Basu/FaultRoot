import type { Service } from '@/api/types';
import { useServices } from '@/api/queries';
import { cn } from 'cn';

/** The services that FaultRoot visits by itself, and how each one last answered. */
export function LiveChecks() {
  const { data: services = [] } = useServices();
  const checked = services.filter(({ address }) => address);
  if (checked.length === 0) return null;

  return (
    <section aria-labelledby="checks-heading">
      <h2 id="checks-heading" className="type-wide text-2xl font-bold">
        Live checks
      </h2>
      <p className="mt-1 text-muted-foreground">
        Visited every minute. An incident opens if one stops answering.
      </p>
      <ul className="mt-4 divide-y overflow-hidden rounded-2xl border bg-card/60">
        {checked.map(({ id, name, address, lastCheck }) => (
          <li key={id} className="px-4 py-3">
            <p className="flex items-baseline justify-between gap-4">
              <span className="truncate font-semibold">{name}</span>
              <CheckResult check={lastCheck} />
            </p>
            <a
              href={address!}
              target="_blank"
              rel="noreferrer"
              className="block truncate text-[0.95rem] text-muted-foreground underline-offset-3 hover:underline"
            >
              {address!.replace(/^https?:\/\/|\/$/g, '')}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function CheckResult({ check }: { check: Service['lastCheck'] }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-2 text-[0.95rem]">
      <span
        aria-hidden
        className={cn(
          'size-2.5 rounded-full',
          !check && 'border-2 border-muted-foreground',
          check && (check.ok ? 'bg-leaf' : 'bg-destructive'),
        )}
      />
      <span className={cn(check && !check.ok && 'font-semibold text-destructive')}>
        {check?.message ?? 'Not checked yet'}
      </span>
    </span>
  );
}
