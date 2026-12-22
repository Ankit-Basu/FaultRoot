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
import { ServiceDialog } from '@/features/services/ServiceDialog';

export function ServicesPage() {
  const services = useServices();
  const [editing, setEditing] = useState<Service | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Service | null>(null);

  return (
    <div className="mx-auto max-w-5xl px-4 pt-10 pb-16 sm:px-6">
      <PageHeader
        title="Services"
        description="What relies on what. These links decide where to look when something fails."
      >
        <Button size="lg" onClick={() => setEditing('new')}>
          Add a service
        </Button>
      </PageHeader>

      <div className="mt-8">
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
    </div>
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

  // Pointing at a service lights up what it relies on (marigold) and what relies on it (green).
  const [pointedAt, setPointedAt] = useState<Service | null>(null);
  const highlight = (service: Service) => {
    if (pointedAt?.dependsOn.includes(service.id)) return 'bg-marigold/15 hover:bg-marigold/15';
    if (pointedAt && service.dependsOn.includes(pointedAt.id)) return 'bg-leaf/15 hover:bg-leaf/15';
    return '';
  };

  return (
    <div className="overflow-hidden rounded-2xl border bg-card/60 px-2">
      <Table className="text-base" onPointerLeave={() => setPointedAt(null)}>
        <TableHeader>
          <TableRow>
            <TableHead>Service</TableHead>
            <TableHead>Team</TableHead>
            <TableHead>Relies on</TableHead>
            <TableHead>Relied on by</TableHead>
            <TableHead>
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {services.map((service) => (
            <TableRow
              key={service.id}
              className={highlight(service)}
              onPointerEnter={() => setPointedAt(service)}
            >
              <TableCell className="py-3 font-semibold">{service.name}</TableCell>
              <TableCell>{service.owner}</TableCell>
              <TableCell className="whitespace-normal">
                {listNames(service.dependsOn) || <Nothing />}
              </TableCell>
              <TableCell className="whitespace-normal">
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
