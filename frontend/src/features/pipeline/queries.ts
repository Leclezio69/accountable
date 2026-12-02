import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';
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

/** Moves dropped while others were still being saved, so a failed one can be put back without touching the rest. */
interface Unsaved {
  /** The deals before the first of these moves. */
  before: Deal[] | undefined;
  /** The moves that haven't failed, in the order they were dropped. */
  moves: Move[];
  /** How many are still being saved. */
  saving: number;
}

const apply = (deals: Deal[], { deal, stage, beforeId, today }: Move) =>
  moveLocally(deals, deal.id, stage, beforeId, today);

/**
 * A drop on the board. The board's copy of the deals changes straight away, so its totals do too (PIPE-4).
 * Then the move is saved, and the deals are fetched again once no other move is being saved. If the save
 * fails, the card goes back and a message says so (PIPE-6, UI-4).
 */
export function useMoveDeal() {
  const queryClient = useQueryClient();
  const unsaved = useRef<Unsaved>({ before: undefined, moves: [], saving: 0 });
  return useMutation({
    mutationFn: ({ deal, stage, beforeId }: Move) =>
      api.post<Deal>(`/deals/${deal.id}/move`, { stage, before_id: beforeId }),
    onMutate: async (move) => {
      await queryClient.cancelQueries({ queryKey: dealKeys.list, exact: true });
      const current = unsaved.current;
      if (current.saving === 0) current.before = queryClient.getQueryData<Deal[]>(dealKeys.list);
      current.moves.push(move);
      current.saving += 1;
      queryClient.setQueryData<Deal[]>(dealKeys.list, (deals) => deals && apply(deals, move));
    },
    onError: (error, move) => {
      // Rebuild the board from before these moves, with every move but this one, so putting this card back
      // can't undo a move that saved or bring back one that failed.
      const current = unsaved.current;
      current.moves = current.moves.filter((other) => other !== move);
      if (current.before) queryClient.setQueryData(dealKeys.list, current.moves.reduce(apply, current.before));
      toast.error(`Couldn't move ${move.deal.name}, so it's back where it was. ${errorMessage(error)}`);
    },
    onSettled: () => {
      const current = unsaved.current;
      current.saving -= 1;
      if (current.saving > 0) return;
      // Fetched only now, so the answer can't move back a card that's still being saved.
      unsaved.current = { before: undefined, moves: [], saving: 0 };
      return queryClient.invalidateQueries();
    },
  });
}
