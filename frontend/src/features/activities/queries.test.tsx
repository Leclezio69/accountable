import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { holdApi } from '../../test/render';
import { useSetDone, type Entry } from './queries';

function followUp(id: number, follow_up_date: string): Entry {
  return {
    id,
    type: 'call',
    description: `Follow-up ${id}`,
    occurred_at: '2026-11-20T17:00:00Z',
    follow_up_date,
    done: false,
    automatic: false,
    contact: null,
    deal: { id: 7, name: 'Website redesign' },
  };
}

const timelineKey = ['deals', 7, 'timeline'];

function setup() {
  const answer = holdApi(/^\/api\/activities\/\d+$/);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const a = followUp(1, '2026-11-28');
  const b = followUp(2, '2026-11-30');
  client.setQueryData(['dashboard'], { follow_ups: [a, b] });
  client.setQueryData(timelineKey, [a, b]);
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  const { result } = renderHook(() => useSetDone(), { wrapper });
  // Both are ticked done, the second while the first is still being saved.
  const tickBoth = async () => {
    act(() => result.current.mutate({ entry: a, done: true }));
    act(() => result.current.mutate({ entry: b, done: true }));
    await waitFor(() => expect(onDashboard()).toEqual([]));
  };
  const onDashboard = () => client.getQueryData<{ follow_ups: Entry[] }>(['dashboard'])?.follow_ups.map((e) => e.id);
  const doneOnTimeline = () => client.getQueryData<Entry[]>(timelineKey)?.map((e) => [e.id, e.done]);
  return { answer, tickBoth, onDashboard, doneOnTimeline };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('useSetDone with ticks that overlap (ACT-4)', () => {
  it("puts back only the tick that failed, and keeps one that's still saving or saved", async () => {
    const { answer, tickBoth, onDashboard, doneOnTimeline } = setup();
    await tickBoth();

    await answer('/api/activities/1', 500);
    await waitFor(() => expect(onDashboard()).toEqual([1]));
    expect(doneOnTimeline()).toEqual([
      [1, false],
      [2, true],
    ]);

    await answer('/api/activities/2', 200, { ...followUp(2, '2026-11-30'), done: true });
    await waitFor(() => expect(onDashboard()).toEqual([1]));
    expect(doneOnTimeline()).toEqual([
      [1, false],
      [2, true],
    ]);
  });

  it('puts follow-ups back on the dashboard in their order when both fail', async () => {
    const { answer, tickBoth, onDashboard, doneOnTimeline } = setup();
    await tickBoth();

    await answer('/api/activities/2', 500);
    await waitFor(() => expect(onDashboard()).toEqual([2]));
    await answer('/api/activities/1', 500);
    await waitFor(() => expect(onDashboard()).toEqual([1, 2]));
    expect(doneOnTimeline()).toEqual([
      [1, false],
      [2, false],
    ]);
  });
});
