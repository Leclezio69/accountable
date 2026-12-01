import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api, errorMessage } from '../../lib/api';
import type { Stage } from '../../lib/stages';
import { dealKeys, type Deal } from '../deals/queries';
import { moveLocally } from './board';

interface Move {
  deal: Deal;
  stage: Stage;
  beforeId: number | null;
  today: string;
}

/**
 * A drop on the board. The board's copy of the deals changes straight away, so its totals do too (PIPE-4).
 * Then the move is saved and the deals are fetched again. If the save fails, the card goes back and a
 * message says so (PIPE-6, UI-4).
 */
export function useMoveDeal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ deal, stage, beforeId }: Move) => api.post<Deal>(`/deals/${deal.id}/move`, { stage, before_id: beforeId }),
    onMutate: async ({ deal, stage, beforeId, today }) => {
      await queryClient.cancelQueries({ queryKey: dealKeys.list, exact: true });
      const previous = queryClient.getQueryData<Deal[]>(dealKeys.list);
      queryClient.setQueryData<Deal[]>(dealKeys.list, (deals) => deals && moveLocally(deals, deal.id, stage, beforeId, today));
      return { previous };
    },
    onError: (error, { deal }, context) => {
      if (context?.previous) queryClient.setQueryData(dealKeys.list, context.previous);
      toast.error(`Couldn't move ${deal.name}, so it's back where it was. ${errorMessage(error)}`);
    },
    onSettled: () => queryClient.invalidateQueries(),
  });
}
