import type { FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { useSendAlert } from '@/api/queries';
import type { Severity } from '@/api/types';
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

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Sends the same request a monitoring tool would, to try the app without one. */
export function SendAlertDialog({ open, onOpenChange }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <SendAlertForm onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function SendAlertForm({ onDone }: { onDone: () => void }) {
  const sendAlert = useSendAlert();
  const navigate = useNavigate();
  const errors = fieldErrors(sendAlert.error);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? '');
    sendAlert.mutate(
      {
        service: text('service'),
        title: text('title'),
        message: text('message'),
        severity: text('severity') as Severity,
      },
      {
        onSuccess: ({ incident, deduplicated }) => {
          toast.success(
            deduplicated
              ? `Added to ${incident.reference}, which is already active`
              : `${incident.reference} opened`,
          );
          onDone();
          void navigate(`/incidents/${incident.id}`);
        },
      },
    );
  };

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <DialogHeader>
        <DialogTitle>Send a test alert</DialogTitle>
        <DialogDescription>
          Does what a monitoring tool would do: it opens an incident, or adds to the one that is
          already active for the same problem.
        </DialogDescription>
      </DialogHeader>
      <Field label="Service" error={errors.service}>
        {(control) => <ServiceSelect name="service" {...control} />}
      </Field>
      <Field label="What is wrong" error={errors.title}>
        {(control) => <Input name="title" placeholder="High error rate" {...control} />}
      </Field>
      <Field label="Details (optional)" error={errors.message}>
        {(control) => <Input name="message" placeholder="5xx responses above 4%" {...control} />}
      </Field>
      <Field label="Severity" error={errors.severity}>
        {(control) => (
          <Select name="severity" defaultValue="critical">
            <SelectTrigger {...control} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="critical">Critical</SelectItem>
              <SelectItem value="warning">Warning</SelectItem>
            </SelectContent>
          </Select>
        )}
      </Field>
      <FormError error={sendAlert.error} />
      <DialogFooter>
        <Button type="submit" disabled={sendAlert.isPending}>
          {sendAlert.isPending ? 'Sending' : 'Send alert'}
        </Button>
      </DialogFooter>
    </form>
  );
}
