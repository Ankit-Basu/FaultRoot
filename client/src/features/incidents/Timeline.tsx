import { useRef, type FormEvent } from 'react';
import { useAddNote } from '@/api/queries';
import type { Incident, TimelineEntry } from '@/api/types';
import { Field, fieldErrors, FormError } from '@/components/Field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useActor } from '@/hooks/useActor';
import { formatDateTime } from '@/lib/format';
import { cn } from 'cn';

const DOTS: Record<TimelineEntry['kind'], string> = {
  opened: 'bg-destructive',
  acknowledged: 'bg-marigold',
  note: 'bg-muted-foreground',
  resolved: 'bg-leaf',
};

export function Timeline({ incident }: { incident: Incident }) {
  return (
    <section aria-labelledby="timeline-heading">
      <h2 id="timeline-heading" className="type-wide text-2xl font-bold">
        Timeline
      </h2>
      <ol className="mt-5">
        {incident.timeline.map((entry, i) => (
          <li key={`${entry.at}-${i}`} className="relative flex gap-4 pb-6 last:pb-0">
            {i < incident.timeline.length - 1 && (
              <span aria-hidden className="absolute top-4 bottom-0 left-[5px] w-0.5 bg-border" />
            )}
            <span
              aria-hidden
              className={cn('relative mt-1.5 size-3 shrink-0 rounded-full', DOTS[entry.kind])}
            />
            <div className="min-w-0">
              <p className="break-words whitespace-pre-line">{entry.message}</p>
              <p className="text-sm text-muted-foreground">
                {entry.actor === 'alert' ? 'From an alert' : entry.actor},{' '}
                <time dateTime={entry.at}>{formatDateTime(entry.at)}</time>
              </p>
            </div>
          </li>
        ))}
      </ol>
      {incident.status !== 'resolved' && <NoteForm incidentId={incident.id} />}
    </section>
  );
}

function NoteForm({ incidentId }: { incidentId: string }) {
  const form = useRef<HTMLFormElement>(null);
  const [actor, setActor] = useActor();
  const addNote = useAddNote(incidentId);
  const errors = fieldErrors(addNote.error);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = String(data.get('actor') ?? '').trim();
    addNote.mutate(
      { actor: name, message: String(data.get('message') ?? '') },
      {
        onSuccess: () => {
          setActor(name);
          form.current?.reset();
        },
      },
    );
  };

  return (
    <form
      ref={form}
      onSubmit={submit}
      className="mt-6 space-y-3 border-t border-border pt-6"
      noValidate
    >
      <Field label="Add a note" error={errors.message}>
        {(control) => (
          <Textarea
            name="message"
            rows={2}
            placeholder="What did you check, and what did you find?"
            {...control}
          />
        )}
      </Field>
      <div className="flex items-end gap-3">
        <div className="grow">
          <Field label="Your name" error={errors.actor}>
            {(control) => (
              <Input
                key={actor}
                name="actor"
                autoComplete="name"
                defaultValue={actor}
                {...control}
              />
            )}
          </Field>
        </div>
        <Button type="submit" variant="secondary" disabled={addNote.isPending}>
          Add note
        </Button>
      </div>
      <FormError error={addNote.error} />
    </form>
  );
}
