import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { holdApi, mockApi, renderWithProviders } from '../../test/render';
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

  it('logs on the record it sits on, then clears the form for the next one', async () => {
    const calls = setup();
    fireEvent.change(screen.getByLabelText(/^Type/), { target: { value: 'call' } });
    fireEvent.change(screen.getByLabelText(/^Follow-up date/), { target: { value: '2026-12-04' } });
    await logCall('Called Dana');

    await waitFor(() => expect(screen.getByLabelText(/^Description/)).toHaveValue(''));
    expect(calls.find((c) => c.method === 'POST')?.body).toEqual({
      deal_id: 7,
      type: 'call',
      description: 'Called Dana',
      follow_up_date: '2026-12-04',
    });
    expect(screen.getByLabelText(/^Type/)).toHaveValue('note');
    expect(screen.getByLabelText(/^Follow-up date/)).toHaveValue('');
  });

  it('says what is wrong next to the field, and keeps what was typed', async () => {
    mockApi({
      'POST /api/activities': () => ({
        status: 422,
        body: { message: 'Check the highlighted fields.', fields: { description: 'Enter a description' } },
      }),
    });
    renderWithProviders(<ActivityComposer on={{ contact_id: 3 }} />);
    fireEvent.change(screen.getByLabelText(/^When/), { target: { value: '' } });
    await logCall('   ');

    expect(await screen.findByText('Enter a description')).toBeVisible();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByLabelText(/^Description/)).toHaveValue('   ');
  });

  it("says why it couldn't be logged when the server can't be reached", async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    renderWithProviders(<ActivityComposer on={{ deal_id: 7 }} />);
    await logCall('Called Dana');

    expect(await screen.findByRole('alert')).toHaveTextContent("Can't reach Accountable's server");
    expect(screen.getByRole('button', { name: 'Log activity' })).toBeEnabled();
  });

  it("can't be sent again while the activity is being logged", async () => {
    const answer = holdApi(/^\/api\/activities$/);
    renderWithProviders(<ActivityComposer on={{ deal_id: 7 }} />);
    await logCall('Called Dana');

    expect(await screen.findByRole('button', { name: 'Logging…' })).toBeDisabled();

    await answer('/api/activities', 201, { id: 1 });
    expect(await screen.findByRole('button', { name: 'Log activity' })).toBeEnabled();
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
