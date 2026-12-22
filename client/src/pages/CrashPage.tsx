import { Button } from '@/components/ui/button';

/** Shown when a page throws while rendering. A reload is the safest way back. */
export function CrashPage() {
  return (
    <div role="alert" className="mx-auto max-w-5xl px-4 py-20 sm:px-6">
      <h1 className="type-wide text-4xl font-extrabold">This page stopped working</h1>
      <p className="mt-2 text-lg text-muted-foreground">
        Nothing you saved is lost. Reload to continue.
      </p>
      <Button size="lg" className="mt-6" onClick={() => window.location.assign('/')}>
        Reload
      </Button>
    </div>
  );
}
