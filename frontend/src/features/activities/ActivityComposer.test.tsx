import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mockApi, renderWithProviders } from '../../test/render';
import { ActivityComposer } from './ActivityComposer';

const logged = (body: unknown) => ({ status: 201, body: { id: 1, ...(body as object) } });

function setup() {
  const calls = mockApi({ 'POST /api/activities': logged });
  renderWithProviders(<ActivityComposer on={{ deal_id: 7 }} />);
  return calls;
}

async function logCall(description: string) {
  fireEvent.change(screen.getByLabelText(/^Description/), { target: { value: description } });
  fireEvent.click(screen.getByRole('button', { name: 'Log activity' }));
}

beforeEach(() => {
  // Only the clock and intervals are faked, so React Query's own timeouts still run.
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
  vi.setSystemTime(new Date(2026, 11, 1, 9, 0));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('ActivityComposer', () => {
  it('keeps "When" at now while the page is open, and lets the server stamp the entry', async () => {
    const calls = setup();
    const when = screen.getByLabelText(/^When/);
    expect(when).toHaveValue('2026-12-01T09:00');

    act(() => vi.advanceTimersByTime(40 * 60_000));
    expect(when).toHaveValue('2026-12-01T09:40');

    await logCall('Called Dana');
    await waitFor(() => expect(calls.find((c) => c.method === 'POST')?.body).toBeDefined());
    expect(calls.find((c) => c.method === 'POST')?.body).not.toHaveProperty('occurred_at');
  });

  it('sends a time changed by hand, and stops following the clock', async () => {
    const calls = setup();
    const when = screen.getByLabelText(/^When/);
    fireEvent.change(when, { target: { value: '2026-11-30T15:30' } });

    act(() => vi.advanceTimersByTime(40 * 60_000));
    expect(when).toHaveValue('2026-11-30T15:30');

    await logCall('Called Dana');
    await waitFor(() =>
      expect(calls.find((c) => c.method === 'POST')?.body).toMatchObject({
        occurred_at: new Date(2026, 10, 30, 15, 30).toISOString(),
      }),
    );
  });
});
