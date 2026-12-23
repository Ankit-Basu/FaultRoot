import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getJson, getText, sendJson } from './client';
import type {
  Change,
  ChangeType,
  Incident,
  Investigation,
  Metrics,
  Service,
  Severity,
} from './types';

/** Incidents and health checks move while people watch them, so these refresh on their own. */
const LIVE = { refetchInterval: 10_000 };

export const useServices = () =>
  useQuery({
    queryKey: ['services'],
    queryFn: () => getJson<Service[]>('/services'),
    ...LIVE,
  });

export const useChanges = (filter: { service?: string; type?: ChangeType }) =>
  useQuery({
    queryKey: ['changes', filter],
    queryFn: () => {
      const params = new URLSearchParams();
      if (filter.service) params.set('service', filter.service);
      if (filter.type) params.set('type', filter.type);
      return getJson<Change[]>(`/changes?${params}`);
    },
  });

export const useIncidents = () =>
  useQuery({
    queryKey: ['incidents'],
    queryFn: () => getJson<Incident[]>('/incidents'),
    ...LIVE,
  });

export const useIncident = (id: string) =>
  useQuery({
    queryKey: ['incidents', id],
    queryFn: () => getJson<Incident>(`/incidents/${id}`),
    ...LIVE,
  });

export const useInvestigation = (id: string | undefined) =>
  useQuery({
    queryKey: ['incidents', id, 'investigation'],
    queryFn: () => getJson<Investigation>(`/incidents/${id}/investigation`),
    enabled: id !== undefined,
  });

export const usePostmortem = (id: string, enabled: boolean) =>
  useQuery({
    queryKey: ['incidents', id, 'postmortem'],
    queryFn: () => getText(`/incidents/${id}/postmortem`),
    enabled,
  });

export const useMetrics = () =>
  useQuery({ queryKey: ['metrics'], queryFn: () => getJson<Metrics>('/metrics') });

/** Almost any write can change a ranking or a total, so a successful one refreshes everything. */
function useWrite<Input, Output>(write: (input: Input) => Promise<Output>) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: write, onSuccess: () => queryClient.invalidateQueries() });
}

export interface AlertInput {
  service: string;
  title: string;
  message: string;
  severity: Severity;
}
export const useSendAlert = () =>
  useWrite((alert: AlertInput) =>
    sendJson<{ incident: Incident; deduplicated: boolean }>('POST', '/alerts', alert),
  );

export const useAcknowledge = (id: string) =>
  useWrite((actor: string) =>
    sendJson<Incident>('POST', `/incidents/${id}/acknowledge`, { actor }),
  );

export const useAddNote = (id: string) =>
  useWrite((note: { actor: string; message: string }) =>
    sendJson<Incident>('POST', `/incidents/${id}/notes`, note),
  );

export interface ResolveInput {
  resolvedBy: string;
  resolution: string;
  rootCauseChangeId: string | null;
}
export const useResolve = (id: string) =>
  useWrite((input: ResolveInput) => sendJson<Incident>('POST', `/incidents/${id}/resolve`, input));

export interface ChangeInput {
  service: string;
  type: ChangeType;
  summary: string;
  author: string;
  reference: string;
  occurredAt?: string;
}
export const useRecordChange = () =>
  useWrite((change: ChangeInput) => sendJson<Change>('POST', '/changes', change));

export type ServiceInput = Pick<Service, 'name' | 'owner' | 'dependsOn'> &
  Partial<Pick<Service, 'repository' | 'address'>>;
export const useSaveService = (id?: string) =>
  useWrite((service: ServiceInput) =>
    id
      ? sendJson<Service>('PATCH', `/services/${id}`, service)
      : sendJson<Service>('POST', '/services', service),
  );

export const useDeleteService = () =>
  useWrite((id: string) => sendJson<undefined>('DELETE', `/services/${id}`));
