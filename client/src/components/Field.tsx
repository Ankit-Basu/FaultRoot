import { useId, type ReactNode } from 'react';
import { ApiError } from '@/api/client';
import { Label } from '@/components/ui/label';

interface Props {
  label: string;
  hint?: string;
  error?: string | undefined;
  /** Receives the ids that tie the control to its label, hint and error. */
  children: (control: {
    id: string;
    'aria-invalid': boolean;
    'aria-describedby': string | undefined;
  }) => ReactNode;
}

export function Field({ label, hint, error, children }: Props) {
  const id = useId();
  const messageId = `${id}-message`;
  const message = error ?? hint;
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children({
        id,
        'aria-invalid': error !== undefined,
        'aria-describedby': message ? messageId : undefined,
      })}
      {message && (
        <p
          id={messageId}
          className={error ? 'text-sm text-destructive' : 'text-sm text-muted-foreground'}
        >
          {message}
        </p>
      )}
    </div>
  );
}

/** Problems with single fields are shown beside them, so this covers only the rest. */
export function FormError({ error }: { error: Error | null }) {
  if (!error || Object.keys(fieldErrors(error)).length > 0) return null;
  return (
    <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
      {error.message}
    </p>
  );
}

export const fieldErrors = (error: Error | null): Record<string, string> =>
  error instanceof ApiError ? error.fields : {};
