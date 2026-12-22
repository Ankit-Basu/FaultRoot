import type { FormEvent } from 'react';
import { toast } from 'sonner';
import { useResolve } from '@/api/queries';
import type { Suspect } from '@/api/types';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useActor } from '@/hooks/useActor';

const NO_CAUSE = 'none';

interface Props {
  incidentId: string;
  suspects: Suspect[];
  /** The change to start with, when it was opened from a suspect. */
  initialCauseId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ResolveDialog({ open, onOpenChange, ...form }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <ResolveForm {...form} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

type FormProps = Omit<Props, 'open' | 'onOpenChange'> & { onDone: () => void };

function ResolveForm({ incidentId, suspects, initialCauseId, onDone }: FormProps) {
  const [actor, setActor] = useActor();
  const resolve = useResolve(incidentId);
  const errors = fieldErrors(resolve.error);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? '').trim();
    const cause = text('cause');
    resolve.mutate(
      {
        resolvedBy: text('resolvedBy'),
        resolution: text('resolution'),
        rootCauseChangeId: cause === NO_CAUSE ? null : cause,
      },
      {
        onSuccess: ({ resolvedBy }) => {
          if (resolvedBy) setActor(resolvedBy);
          toast.success('Resolved. The post-mortem draft is ready.');
          onDone();
        },
      },
    );
  };

  return (
    <form onSubmit={submit} className="min-w-0 space-y-4" noValidate>
      <DialogHeader>
        <DialogTitle>Resolve incident</DialogTitle>
        <DialogDescription>
          The cause you confirm goes into the post-mortem and shows how well the ranking is doing.
        </DialogDescription>
      </DialogHeader>
      <Field label="Root cause" error={errors.rootCauseChangeId}>
        {(control) => (
          <Select name="cause" defaultValue={initialCauseId ?? NO_CAUSE}>
            <SelectTrigger {...control} className="w-full min-w-0">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {suspects.map(({ change }) => (
                <SelectItem key={change.id} value={change.id}>
                  {change.summary} ({change.service.name})
                </SelectItem>
              ))}
              <SelectItem value={NO_CAUSE}>None of the recorded changes</SelectItem>
            </SelectContent>
          </Select>
        )}
      </Field>
      <Field label="What fixed it" error={errors.resolution}>
        {(control) => (
          <Textarea
            name="resolution"
            rows={3}
            placeholder="Put the index back and restarted the service."
            {...control}
          />
        )}
      </Field>
      <Field label="Your name" error={errors.resolvedBy}>
        {(control) => (
          <Input name="resolvedBy" autoComplete="name" defaultValue={actor} {...control} />
        )}
      </Field>
      <FormError error={resolve.error} />
      <DialogFooter>
        <Button type="submit" disabled={resolve.isPending}>
          {resolve.isPending ? 'Resolving' : 'Resolve incident'}
        </Button>
      </DialogFooter>
    </form>
  );
}
