import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';

/** Says what is missing and what to do about it. */
export function EmptyState({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-input px-6 py-10 text-center">
      <p className="text-lg font-semibold">{title}</p>
      <div className="mx-auto mt-1 max-w-prose text-muted-foreground">{children}</div>
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: Error; onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="mx-auto my-12 max-w-lg rounded-lg border border-destructive/40 bg-card px-6 py-8 text-center"
    >
      <p className="text-lg font-semibold">This page could not be loaded</p>
      <p className="mt-1 text-muted-foreground">{error.message}</p>
      <Button className="mt-4" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}
