import { useServices } from '@/api/queries';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

interface Props {
  name: string;
  id: string;
  'aria-invalid': boolean;
  'aria-describedby': string | undefined;
}

export function ServiceSelect({ name, ...trigger }: Props) {
  const { data: services = [] } = useServices();
  return (
    <Select name={name}>
      <SelectTrigger {...trigger} className="w-full">
        <SelectValue placeholder="Choose a service" />
      </SelectTrigger>
      <SelectContent>
        {services.map((service) => (
          <SelectItem key={service.id} value={service.name}>
            {service.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
