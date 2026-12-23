import type { Change } from '@/api/types';

/** A release or ticket number, or a link to the commit when the change came from GitHub. */
export function ChangeReference({ change }: { change: Change }) {
  if (!change.url) return change.reference;
  return (
    <a
      href={change.url}
      target="_blank"
      rel="noreferrer"
      className="font-mono text-[0.92em] underline underline-offset-3 hover:decoration-marigold hover:decoration-2"
    >
      {change.reference}
    </a>
  );
}
