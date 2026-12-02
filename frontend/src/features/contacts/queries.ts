import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import type { Status } from '../../lib/stages';
import type { Deal } from '../deals/queries';

export interface Contact {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  organization_id: number | null;
  organization_name: string | null;
  status: Status;
}

export interface ContactDetail extends Contact {
  deals: Deal[];
}

export interface ContactInput {
  name: string;
  email: string;
  phone: string;
  job_title: string;
  organization_id: number | null;
  status: Status;
}

export interface ContactImpact {
  activities: number;
  deals: number;
}

export const contactKeys = {
  list: ['contacts'] as const,
  detail: (id: number) => ['contacts', id] as const,
};

export function useContacts() {
  return useQuery({
    queryKey: contactKeys.list,
    queryFn: ({ signal }) => api.get<Contact[]>('/contacts', signal),
  });
}

export function useContact(id: number | null) {
  return useQuery({
    queryKey: contactKeys.detail(id ?? 0),
    queryFn: ({ signal }) => api.get<ContactDetail>(`/contacts/${id}`, signal),
    enabled: id !== null,
  });
}

/** The counts for the delete confirmation. `active` turns off once the delete starts, so the gone record isn't asked for again. */
export function useContactImpact(id: number, active: boolean) {
  return useQuery({
    queryKey: ['contacts', id, 'impact'],
    queryFn: ({ signal }) => api.get<ContactImpact>(`/contacts/${id}/impact`, signal),
    enabled: active,
    staleTime: 0,
    gcTime: 0,
  });
}

export function useSaveContact() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id?: number; input: ContactInput }) =>
      id === undefined ? api.post<Contact>('/contacts', input) : api.patch<Contact>(`/contacts/${id}`, input),
    onSuccess: () => queryClient.invalidateQueries(),
  });
}

export function useDeleteContact() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete(`/contacts/${id}`),
    onSuccess: (_, id) => {
      // The record is gone, so refresh everything except its own page, timeline and counts. Asking for those
      // again would only get a 404 while its page moves on. Don't wait, so the page can move on first.
      void queryClient.invalidateQueries({
        predicate: (query) => !(query.queryKey[0] === 'contacts' && query.queryKey[1] === id),
      });
    },
  });
}
