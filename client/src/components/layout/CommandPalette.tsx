import { useNavigate } from 'react-router';
import { useIncidents } from '@/api/queries';
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { incidentHeading } from '@/lib/format';
import type { DialogName } from './AppShell';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenDialog: (name: DialogName) => void;
}

export function CommandPalette({ open, onOpenChange, onOpenDialog }: Props) {
  const navigate = useNavigate();
  const { data: incidents = [] } = useIncidents();

  const run = (action: () => void) => () => {
    onOpenChange(false);
    action();
  };

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Go to"
      description="Find an incident, a page or an action"
    >
      <CommandInput placeholder="Find an incident, a page or an action" />
      <CommandList>
        <CommandEmpty>Nothing matches that.</CommandEmpty>
        <CommandGroup heading="Actions">
          <CommandItem onSelect={run(() => onOpenDialog('alert'))}>Send a test alert</CommandItem>
          <CommandItem onSelect={run(() => onOpenDialog('change'))}>Record a change</CommandItem>
        </CommandGroup>
        <CommandGroup heading="Pages">
          <CommandItem onSelect={run(() => navigate('/'))}>Incidents</CommandItem>
          <CommandItem onSelect={run(() => navigate('/changes'))}>Changes</CommandItem>
          <CommandItem onSelect={run(() => navigate('/services'))}>Services</CommandItem>
        </CommandGroup>
        <CommandGroup heading="Incidents">
          {incidents.map((incident) => (
            <CommandItem
              key={incident.id}
              value={`${incident.reference} ${incidentHeading(incident)}`}
              onSelect={run(() => navigate(`/incidents/${incident.id}`))}
            >
              {incidentHeading(incident)}
              <span className="ml-auto text-muted-foreground">{incident.reference}</span>
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
