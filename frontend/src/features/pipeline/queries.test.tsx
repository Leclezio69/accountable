import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Stage } from '../../lib/stages';
import { holdApi } from '../../test/render';
import { dealKeys, type Deal } from '../deals/queries';
import { useMoveDeal } from './queries';

const today = '2026-11-29';

function deal(id: number, stage: Stage, position: number): Deal {
  return {
    id,
    name: `Deal ${id}`,
    organization_id: 1,
    organization_name: 'Org',
    main_contact_id: null,
    main_contact_name: null,
    stage,
    value: 10_000,
    probability: 10,
    expected_revenue: 1_000,
    close_date: '2026-12-29',
    late: false,
    position,
    furthest_stage: stage,
  };
}

/** Holds each move until the test answers it. Anything else fails, as if the server had stopped. */
function holdMoves() {
  const answer = holdApi(/^\/api\/deals\/\d+\/move$/);
  return (id: number, status: number) => answer(`/api/deals/${id}/move`, status);
}

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const a = deal(1, 'new', 0);
  const b = deal(2, 'new', 1);
  client.setQueryData(dealKeys.list, [a, b]);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const { result } = renderHook(() => useMoveDeal(), { wrapper });
  const stageOf = (id: number) => client.getQueryData<Deal[]>(dealKeys.list)?.find((d) => d.id === id)?.stage;
  // Both cards go to the bottom of Proposal, the second dropped while the first is still being saved.
  const moveBoth = async () => {
    act(() => result.current.mutate({ deal: a, stage: 'proposal', beforeId: null, today }));
    await waitFor(() => expect(stageOf(1)).toBe('proposal'));
    act(() => result.current.mutate({ deal: b, stage: 'proposal', beforeId: null, today }));
    await waitFor(() => expect(stageOf(2)).toBe('proposal'));
  };
  return { client, stageOf, moveBoth };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('useMoveDeal with moves that overlap (PIPE-6)', () => {
  it('puts both cards back when both moves fail', async () => {
    const answer = holdMoves();
    const { stageOf, moveBoth } = setup();
    await moveBoth();

    await answer(1, 500);
    await answer(2, 500);
    await waitFor(() => expect(stageOf(2)).toBe('new'));
    expect(stageOf(1)).toBe('new');
  });

  it("puts back only the move that failed, and keeps one that's still saving or saved", async () => {
    const answer = holdMoves();
    const { stageOf, moveBoth } = setup();
    await moveBoth();

    await answer(1, 500);
    await waitFor(() => expect(stageOf(1)).toBe('new'));
    expect(stageOf(2)).toBe('proposal');

    await answer(2, 200);
    await waitFor(() => expect(stageOf(2)).toBe('proposal'));
    expect(stageOf(1)).toBe('new');
  });

  it('fetches the deals again only once every move has settled, so a card being saved does not jump back', async () => {
    const answer = holdMoves();
    const { client, moveBoth } = setup();
    await moveBoth();
    const invalidated = () => client.getQueryState(dealKeys.list)?.isInvalidated;

    await answer(1, 200);
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
    expect(invalidated()).toBe(false);

    await answer(2, 200);
    await waitFor(() => expect(invalidated()).toBe(true));
  });
});
