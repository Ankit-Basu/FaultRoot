import type { FormEvent } from 'react';
import { toast } from 'sonner';
import { useSaveService } from '@/api/queries';
import type { Service } from '@/api/types';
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
import { useFetchCommits } from '@/features/changes/useFetchCommits';
import { isPublicDemo } from '@/lib/demo';

interface Props {
  /** The service to edit, "new" to add one, or null when closed. */
  target: Service | 'new' | null;
  services: Service[];
  onClose: () => void;
}

export function ServiceDialog({ target, services, onClose }: Props) {
  return (
    <Dialog open={target !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        {target && (
          <ServiceForm
            service={target === 'new' ? undefined : target}
            services={services}
            onDone={onClose}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

interface FormProps {
  service: Service | undefined;
  services: Service[];
  onDone: () => void;
}

function ServiceForm({ service, services, onDone }: FormProps) {
  const save = useSaveService(service?.id);
  const fetchCommits = useFetchCommits();
  const errors = fieldErrors(save.error);
  const others = services.filter(({ id }) => id !== service?.id);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    save.mutate(
      {
        name: String(form.get('name')).trim(),
        owner: String(form.get('owner')).trim(),
        dependsOn: form.getAll('dependsOn').map(String),
        ...(!isPublicDemo() && {
          repository: String(form.get('repository')).trim() || null,
          address: String(form.get('address')).trim() || null,
        }),
      },
      {
        onSuccess: (saved) => {
          toast.success(service ? `${saved.name} saved` : `${saved.name} added`);
          if (saved.repository && saved.repository !== service?.repository) {
            fetchCommits.mutate(saved.name);
          }
          onDone();
        },
      },
    );
  };

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <DialogHeader>
        <DialogTitle>{service ? `Edit ${service.name}` : 'Add a service'}</DialogTitle>
        <DialogDescription>
          What a service relies on decides where FaultRoot looks when it fails.
        </DialogDescription>
      </DialogHeader>
      <Field
        label="Name"
        hint="Lowercase with hyphens. Alerts and changes use this name."
        error={errors.name}
      >
        {(control) => (
          <Input name="name" placeholder="payments-api" defaultValue={service?.name} {...control} />
        )}
      </Field>
      <Field label="Team that owns it" error={errors.owner}>
        {(control) => (
          <Input name="owner" placeholder="Payments" defaultValue={service?.owner} {...control} />
        )}
      </Field>
      {!isPublicDemo() && (
        <>
          <Field
            label="GitHub repository"
            hint="Optional. Its commits are recorded as deploys."
            error={errors.repository}
          >
            {(control) => (
              <Input
                name="repository"
                placeholder="owner/name"
                defaultValue={service?.repository ?? ''}
                {...control}
              />
            )}
          </Field>
          <Field
            label="Address to check"
            hint="Optional. An incident opens when it stops answering."
            error={errors.address}
          >
            {(control) => (
              <Input
                name="address"
                inputMode="url"
                placeholder="https://example.com"
                defaultValue={service?.address ?? ''}
                {...control}
              />
            )}
          </Field>
        </>
      )}
      {others.length > 0 && (
        <fieldset>
          <legend className="text-sm font-medium">Relies on</legend>
          <div className="mt-2 grid max-h-44 grid-cols-2 gap-x-4 overflow-y-auto rounded-md border p-3">
            {others.map(({ id, name }) => (
              <label key={id} className="flex min-w-0 items-center gap-2 py-1 text-[0.95rem]">
                <input
                  type="checkbox"
                  name="dependsOn"
                  value={id}
                  defaultChecked={service?.dependsOn.includes(id)}
                  className="size-4 shrink-0 accent-primary"
                />
                <span className="truncate">{name}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <FormError error={save.error} />
      <DialogFooter>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? 'Saving' : service ? 'Save changes' : 'Add service'}
        </Button>
      </DialogFooter>
    </form>
  );
}
