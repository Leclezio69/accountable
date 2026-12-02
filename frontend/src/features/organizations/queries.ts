import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import type { Contact } from '../contacts/queries';
import type { Deal } from '../deals/queries';

export interface Organization {
  id: number;
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
  contact_count: number;
  open_deal_count: number;
  open_value: number;
}

export interface OrganizationDetail extends Organization {
  contacts: Contact[];
  deals: Deal[];
}

export interface OrganizationInput {
  name: string;
  website: string;
  industry: string;
  notes: string;
}

export interface OrganizationImpact {
  contacts: number;
  deals: number;
  activities: number;
}

export const organizationKeys = {
  list: ['organizations'] as const,
  detail: (id: number) => ['organizations', id] as const,
};

export function useOrganizations() {
  return useQuery({
    queryKey: organizationKeys.list,
    queryFn: ({ signal }) => api.get<Organization[]>('/organizations', signal),
  });
}

export function useOrganization(id: number) {
  return useQuery({
    queryKey: organizationKeys.detail(id),
    queryFn: ({ signal }) => api.get<OrganizationDetail>(`/organizations/${id}`, signal),
  });
}

/** The counts for the delete confirmation. `active` turns off once the delete starts, so the gone record isn't asked for again. */
export function useOrganizationImpact(id: number, active: boolean) {
  return useQuery({
    queryKey: ['organizations', id, 'impact'],
    queryFn: ({ signal }) => api.get<OrganizationImpact>(`/organizations/${id}/impact`, signal),
    enabled: active,
    staleTime: 0,
    gcTime: 0,
  });
}

/** Adds an organization, or edits one when given its id. Every view refreshes once it's saved. */
export function useSaveOrganization() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id?: number; input: OrganizationInput }) =>
      id === undefined
        ? api.post<Organization>('/organizations', input)
        : api.patch<Organization>(`/organizations/${id}`, input),
    onSuccess: () => queryClient.invalidateQueries(),
  });
}

export function useDeleteOrganization() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete(`/organizations/${id}`),
    onSuccess: (_, id) => {
      // The record is gone, so refresh everything except its own page, timeline and counts. Asking for those
      // again would only get a 404 while its page moves on. Don't wait, so the page can move on first.
      void queryClient.invalidateQueries({
        predicate: (query) => !(query.queryKey[0] === 'organizations' && query.queryKey[1] === id),
      });
    },
  });
}
