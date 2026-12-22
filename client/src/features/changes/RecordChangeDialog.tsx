import type { FormEvent } from 'react';
import { toast } from 'sonner';
import { useRecordChange } from '@/api/queries';
import { changeTypes, type ChangeType } from '@/api/types';
import { Field, fieldErrors, FormError } from '@/components/Field';
import { ServiceSelect } from '@/components/ServiceSelect';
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
import { useActor } from '@/hooks/useActor';
import { changeTypeLabel } from '@/lib/format';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function RecordChangeDialog({ open, onOpenChange }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <RecordChangeForm onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function RecordChangeForm({ onDone }: { onDone: () => void }) {
  const [actor, setActor] = useActor();
  const recordChange = useRecordChange();
  const errors = fieldErrors(recordChange.error);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? '').trim();
    // The input holds local time without a zone. An empty one means "just now".
    const occurredAt = text('occurredAt');
    recordChange.mutate(
      {
        service: text('service'),
        type: text('type') as ChangeType,
        summary: text('summary'),
        author: text('author'),
        reference: text('reference'),
        ...(occurredAt && { occurredAt: new Date(occurredAt).toISOString() }),
      },
      {
        onSuccess: (change) => {
          setActor(change.author);
          toast.success(`Change to ${change.service.name} recorded`);
          onDone();
        },
      },
    );
  };

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <DialogHeader>
        <DialogTitle>Record a change</DialogTitle>
        <DialogDescription>
          A pipeline can send these on its own with POST /api/changes.
        </DialogDescription>
      </DialogHeader>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Service" error={errors.service}>
          {(control) => <ServiceSelect name="service" {...control} />}
        </Field>
        <Field label="Kind of change" error={errors.type}>
          {(control) => (
            <Select name="type" defaultValue="deploy">
              <SelectTrigger {...control} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {changeTypes.map((type) => (
                  <SelectItem key={type} value={type}>
                    {changeTypeLabel[type]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </Field>
      </div>
      <Field label="What changed" error={errors.summary}>
        {(control) => <Input name="summary" placeholder="Release 2.15.0" {...control} />}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Who made it" error={errors.author}>
          {(control) => <Input name="author" defaultValue={actor} {...control} />}
        </Field>
        <Field label="Commit or ticket (optional)" error={errors.reference}>
          {(control) => <Input name="reference" placeholder="9f3a21c" {...control} />}
        </Field>
      </div>
      <Field label="When" hint="Leave empty if it just happened." error={errors.occurredAt}>
        {(control) => <Input name="occurredAt" type="datetime-local" {...control} />}
      </Field>
      <FormError error={recordChange.error} />
      <DialogFooter>
        <Button type="submit" disabled={recordChange.isPending}>
          {recordChange.isPending ? 'Recording' : 'Record change'}
        </Button>
      </DialogFooter>
    </form>
  );
}
