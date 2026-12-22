import { BellRingIcon, CheckIcon, MessageSquareIcon, UserCheckIcon } from 'lucide-react';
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

const MARKS = {
  opened: { Icon: BellRingIcon, className: 'bg-destructive text-destructive-foreground' },
  acknowledged: { Icon: UserCheckIcon, className: 'bg-marigold text-marigold-foreground' },
  note: { Icon: MessageSquareIcon, className: 'bg-secondary text-secondary-foreground' },
  resolved: { Icon: CheckIcon, className: 'bg-primary text-primary-foreground' },
} satisfies Record<TimelineEntry['kind'], object>;

export function Timeline({ incident }: { incident: Incident }) {
  return (
    <section aria-labelledby="timeline-heading">
      <h2 id="timeline-heading" className="type-wide text-2xl font-bold">
        Timeline
      </h2>
      <ol className="mt-5">
        {incident.timeline.map((entry, i) => (
          <TimelineItem key={`${entry.at}-${i}`} entry={entry} />
        ))}
      </ol>
      {incident.status !== 'resolved' && <NoteForm incidentId={incident.id} />}
    </section>
  );
}

function TimelineItem({ entry }: { entry: TimelineEntry }) {
  const { Icon, className } = MARKS[entry.kind];
  return (
    <li className="group relative flex gap-4 pb-6 last:pb-0">
      <span
        aria-hidden
        className="absolute top-9 bottom-0 left-[1.05rem] w-0.5 bg-border group-last:hidden"
      />
      <span
        aria-hidden
        className={cn('grid size-9 shrink-0 place-items-center rounded-full', className)}
      >
        <Icon className="size-4.5" strokeWidth={1.9} />
      </span>
      <div className="min-w-0 pt-0.5">
        <p className="break-words whitespace-pre-line">{entry.message}</p>
        <p className="text-sm text-muted-foreground">
          {entry.actor === 'alert' ? 'From an alert' : entry.actor},{' '}
          <time dateTime={entry.at}>{formatDateTime(entry.at)}</time>
        </p>
      </div>
    </li>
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
