import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import type { Stage } from '../../lib/stages';

export interface Deal {
  id: number;
  name: string;
  organization_id: number;
  organization_name: string;
  main_contact_id: number | null;
  main_contact_name: string | null;
  stage: Stage;
  value: number;
  probability: number;
  expected_revenue: number;
  close_date: string;
  late: boolean;
  position: number;
  furthest_stage: Stage;
}

/** What the deal form sends. Numbers it can't read are sent as typed, so the server can say what's wrong. */
export interface DealInput {
  name: string;
  organization_id: number | null;
  main_contact_id: number | null;
  stage: Stage;
  value: number | string | null;
  probability: number | string | null;
  close_date: string | null;
}

export interface DealImpact {
  activities: number;
}

export const dealKeys = {
  list: ['deals'] as const,
  detail: (id: number) => ['deals', id] as const,
};

export function useDeals() {
  return useQuery({
    queryKey: dealKeys.list,
    queryFn: ({ signal }) => api.get<Deal[]>('/deals', signal),
  });
}

export function useDeal(id: number) {
  return useQuery({
    queryKey: dealKeys.detail(id),
    queryFn: ({ signal }) => api.get<Deal>(`/deals/${id}`, signal),
  });
}

/** The counts for the delete confirmation. `active` turns off once the delete starts, so the gone record isn't asked for again. */
export function useDealImpact(id: number, active: boolean) {
  return useQuery({
    queryKey: ['deals', id, 'impact'],
    queryFn: ({ signal }) => api.get<DealImpact>(`/deals/${id}/impact`, signal),
    enabled: active,
    staleTime: 0,
    gcTime: 0,
  });
}

export function useSaveDeal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id?: number; input: Partial<DealInput> }) =>
      id === undefined ? api.post<Deal>('/deals', input) : api.patch<Deal>(`/deals/${id}`, input),
    onSuccess: () => queryClient.invalidateQueries(),
  });
}

export function useDeleteDeal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete(`/deals/${id}`),
    onSuccess: (_, id) => {
      // The record is gone, so refresh everything except its own page, timeline and counts. Asking for those
      // again would only get a 404 while its page moves on. Don't wait, so the page can move on first.
      void queryClient.invalidateQueries({
        predicate: (query) => !(query.queryKey[0] === 'deals' && query.queryKey[1] === id),
      });
    },
  });
}
