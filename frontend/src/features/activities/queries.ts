import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api, errorMessage } from '../../lib/api';

export type ActivityType = 'note' | 'call' | 'email';
export type EntryType = ActivityType | 'stage_change' | 'became_customer';

export interface Ref {
  id: number;
  name: string;
}

/** One timeline entry, with the contact or deal it was logged on (ACT-2). */
export interface Entry {
  id: number;
  type: EntryType;
  description: string;
  occurred_at: string;
  follow_up_date: string | null;
  done: boolean;
  /** Stage changes and "Became a customer", which can't be edited or deleted (STG-7). */
  automatic: boolean;
  contact: Ref | null;
  deal: Ref | null;
}

export type TimelineOwner = 'organizations' | 'contacts' | 'deals';

export interface ActivityInput {
  type: ActivityType;
  description: string;
  occurred_at: string;
  follow_up_date: string | null;
}

export const timelineKey = (owner: TimelineOwner, id: number) => [owner, id, 'timeline'] as const;

export function useTimeline(owner: TimelineOwner, id: number) {
  return useQuery({
    queryKey: timelineKey(owner, id),
    queryFn: ({ signal }) => api.get<Entry[]>(`/${owner}/${id}/timeline`, signal),
  });
}

export function useLogActivity() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ActivityInput & ({ contact_id: number } | { deal_id: number })) =>
      api.post<Entry>('/activities', input),
    onSuccess: () => queryClient.invalidateQueries(),
  });
}

export function useEditActivity() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: Partial<ActivityInput> & { done?: boolean } }) =>
      api.patch<Entry>(`/activities/${id}`, input),
    onSuccess: () => queryClient.invalidateQueries(),
  });
}

export function useDeleteActivity() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete(`/activities/${id}`),
    onSuccess: () => queryClient.invalidateQueries(),
  });
}

interface DashboardWithFollowUps {
  follow_ups: Entry[];
}

/** Applies a Done tick to every cached list it appears in. */
function applyDone(queryClient: QueryClient, id: number, done: boolean) {
  queryClient.setQueriesData<Entry[]>({ predicate: (query) => query.queryKey.at(-1) === 'timeline' }, (entries) =>
    entries?.map((entry) => (entry.id === id ? { ...entry, done } : entry)),
  );
  // Ticking a follow-up takes it off the dashboard's list (DASH-6).
  queryClient.setQueryData<DashboardWithFollowUps>(['dashboard'], (dashboard) =>
    dashboard && done ? { ...dashboard, follow_ups: dashboard.follow_ups.filter((entry) => entry.id !== id) } : dashboard,
  );
}

/**
 * Marks a follow-up done or not done, from the dashboard or any timeline (ACT-4). The tick shows straight away,
 * and goes back with a message if the save fails.
 */
export function useSetDone() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ entry, done }: { entry: Entry; done: boolean }) => api.patch<Entry>(`/activities/${entry.id}`, { done }),
    onMutate: async ({ entry, done }) => {
      await queryClient.cancelQueries({ predicate: (query) => query.queryKey.at(-1) === 'timeline' || query.queryKey[0] === 'dashboard' });
      const snapshot = queryClient.getQueriesData({});
      applyDone(queryClient, entry.id, done);
      return { snapshot };
    },
    onError: (error, { entry }, context) => {
      context?.snapshot.forEach(([key, data]) => queryClient.setQueryData(key, data));
      toast.error(`Couldn't update "${entry.description}". ${errorMessage(error)}`);
    },
    onSettled: () => queryClient.invalidateQueries(),
  });
}
