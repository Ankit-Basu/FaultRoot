import { Link } from 'react-router';
import { Button } from '@/components/ui/button';

export function NotFoundPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-20 sm:px-6">
      <h1 className="type-wide text-4xl font-extrabold">There is no page here</h1>
      <p className="mt-2 text-lg text-muted-foreground">The link may be old or mistyped.</p>
      <Button asChild size="lg" className="mt-6">
        <Link to="/">See all incidents</Link>
      </Button>
    </div>
  );
}
