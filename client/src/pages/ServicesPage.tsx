import { PencilIcon, Trash2Icon } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { useDeleteService, useServices } from '@/api/queries';
import type { Service } from '@/api/types';
import { PageHeader } from '@/components/layout/PageHeader';
import { EmptyState, ErrorState } from '@/components/PageState';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { CheckResult } from '@/features/services/LiveChecks';
import { ServiceDialog } from '@/features/services/ServiceDialog';
import { ServiceMap } from '@/features/services/ServiceMap';

export function ServicesPage() {
  const services = useServices();
  const [editing, setEditing] = useState<Service | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Service | null>(null);

  return (
    <>
      <div className="mx-auto max-w-7xl px-4 pt-10 sm:px-6">
        <PageHeader
          title="Services"
          description="What relies on what. Choose a service to see what happens if it fails."
        >
          <Button size="lg" onClick={() => setEditing('new')}>
            Add a service
          </Button>
        </PageHeader>
      </div>

      {services.data && services.data.length > 0 && (
        <ServiceMap services={services.data} onEdit={setEditing} />
      )}
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        {services.error && (
          <ErrorState error={services.error} onRetry={() => void services.refetch()} />
        )}
        {services.isPending && <Skeleton className="h-96" />}
        {services.data?.length === 0 && (
          <EmptyState title="No services yet">
            Add the things you run, starting with databases and other services that rely on nothing.
          </EmptyState>
        )}
        {services.data && services.data.length > 0 && (
          <ServiceTable services={services.data} onEdit={setEditing} onDelete={setDeleting} />
        )}
      </div>

      <ServiceDialog
        target={editing}
        services={services.data ?? []}
        onClose={() => setEditing(null)}
      />
      <DeleteDialog service={deleting} onClose={() => setDeleting(null)} />
    </>
  );
}

interface TableProps {
  services: Service[];
  onEdit: (service: Service) => void;
  onDelete: (service: Service) => void;
}

function ServiceTable({ services, onEdit, onDelete }: TableProps) {
  const names = new Map(services.map(({ id, name }) => [id, name]));
  const listNames = (ids: string[]) => ids.flatMap((id) => names.get(id) ?? []).join(', ');
  const dependentsOf = (id: string) =>
    services.filter(({ dependsOn }) => dependsOn.includes(id)).map((service) => service.id);

  return (
    <div className="overflow-hidden rounded-2xl border bg-card/60 px-2">
      <Table className="text-base">
        <TableHeader>
          <TableRow>
            <TableHead>Service</TableHead>
            <TableHead>Team</TableHead>
            <TableHead className="max-md:hidden">Relies on</TableHead>
            <TableHead className="max-md:hidden">Relied on by</TableHead>
            <TableHead>
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {services.map((service) => (
            <TableRow key={service.id}>
              <TableCell className="py-3 wrap-break-word max-md:whitespace-normal">
                <span className="font-semibold">{service.name}</span>
                {service.address && (
                  <span className="block">
                    <CheckResult check={service.lastCheck} />
                  </span>
                )}
                {service.repository && (
                  <a
                    href={`https://github.com/${service.repository}`}
                    target="_blank"
                    rel="noreferrer"
                    className="block text-[0.95rem] text-muted-foreground underline underline-offset-3"
                  >
                    {service.repository}
                  </a>
                )}
              </TableCell>
              <TableCell>{service.owner}</TableCell>
              <TableCell className="whitespace-normal max-md:hidden">
                {listNames(service.dependsOn) || <Nothing />}
              </TableCell>
              <TableCell className="whitespace-normal max-md:hidden">
                {listNames(dependentsOf(service.id)) || <Nothing />}
              </TableCell>
              <TableCell className="text-right">
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Edit ${service.name}`}
                  onClick={() => onEdit(service)}
                >
                  <PencilIcon />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Delete ${service.name}`}
                  onClick={() => onDelete(service)}
                >
                  <Trash2Icon />
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

const Nothing = () => <span className="text-muted-foreground">Nothing</span>;

function DeleteDialog({ service, onClose }: { service: Service | null; onClose: () => void }) {
  const deleteService = useDeleteService();
  const close = () => {
    deleteService.reset();
    onClose();
  };
  const confirm = (target: Service) =>
    deleteService.mutate(target.id, {
      onSuccess: () => {
        toast.success(`${target.name} deleted`);
        close();
      },
    });

  return (
    <Dialog open={service !== null} onOpenChange={(open) => !open && close()}>
      <DialogContent>
        {service && (
          <>
            <DialogHeader>
              <DialogTitle>Delete {service.name}?</DialogTitle>
              <DialogDescription>
                This cannot be undone. A service with changes, incidents or others relying on it is
                kept.
              </DialogDescription>
            </DialogHeader>
            {deleteService.error && (
              <p
                role="alert"
                className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive"
              >
                {deleteService.error.message}
              </p>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={close}>
                Keep it
              </Button>
              <Button
                variant="destructive"
                disabled={deleteService.isPending}
                onClick={() => confirm(service)}
              >
                Delete service
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
