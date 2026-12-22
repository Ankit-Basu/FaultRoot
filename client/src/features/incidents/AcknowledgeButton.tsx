import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { useAcknowledge } from '@/api/queries';
import type { Incident } from '@/api/types';
import { Field, fieldErrors, FormError } from '@/components/Field';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useActor } from '@/hooks/useActor';

/**
 * One click when we know who is here. The first time, it asks.
 *
 * Keep this mounted after the incident is acknowledged. TanStack Query drops the callbacks given to
 * `mutate` when their component unmounts, and then the name would not be remembered.
 */
export function AcknowledgeButton({ incident }: { incident: Incident }) {
  const [actor, setActor] = useActor();
  const [asking, setAsking] = useState(false);
  const acknowledge = useAcknowledge(incident.id);

  const submit = (name: string) =>
    acknowledge.mutate(name, {
      onSuccess: () => {
        setActor(name);
        setAsking(false);
        toast.success('Acknowledged');
      },
      onError: (error) => {
        if (!asking) toast.error(error.message);
      },
    });

  const submitName = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    submit(String(new FormData(event.currentTarget).get('actor') ?? '').trim());
  };

  return (
    <>
      {incident.status === 'open' && (
        <Button
          variant="outline"
          size="lg"
          disabled={acknowledge.isPending}
          onClick={() => (actor ? submit(actor) : setAsking(true))}
        >
          Acknowledge
        </Button>
      )}
      <Dialog open={asking} onOpenChange={setAsking}>
        <DialogContent>
          <form onSubmit={submitName} className="space-y-4" noValidate>
            <DialogHeader>
              <DialogTitle>Who is acknowledging?</DialogTitle>
              <DialogDescription>
                Your name goes on the timeline. This browser will remember it.
              </DialogDescription>
            </DialogHeader>
            <Field label="Your name" error={fieldErrors(acknowledge.error).actor}>
              {(control) => <Input name="actor" autoComplete="name" {...control} />}
            </Field>
            <FormError error={acknowledge.error} />
            <DialogFooter>
              <Button type="submit" disabled={acknowledge.isPending}>
                Acknowledge
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
