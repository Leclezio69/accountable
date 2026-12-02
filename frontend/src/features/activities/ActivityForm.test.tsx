import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { holdApi, mockApi, renderWithProviders } from '../../test/render';
import { ActivityForm } from './ActivityForm';
import type { Entry } from './queries';

// Logged with the default "When", so the server stamped it with seconds.
const entry: Entry = {
  id: 5,
  type: 'note',
  description: 'Called Dana',
  occurred_at: '2026-11-30T22:30:40.123000Z',
  follow_up_date: null,
  done: false,
  automatic: false,
  contact: null,
  deal: { id: 7, name: 'Website redesign' },
};

function setup() {
  const calls = mockApi({
    'PATCH /api/activities/5': (body: unknown) =>
      (body as { occurred_at?: string }).occurred_at === ''
        ? {
            status: 422,
            body: { message: 'Check the highlighted fields.', fields: { occurred_at: 'Enter a valid date' } },
          }
        : { status: 200, body: { ...entry, ...(body as object) } },
  });
  renderWithProviders(<ActivityForm entry={entry} onClose={vi.fn()} />);
  return calls;
}

const save = () => fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
const patched = (calls: ReturnType<typeof mockApi>) => calls.find((c) => c.method === 'PATCH')?.body;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ActivityForm (ACT-3)', () => {
  it("leaves the time alone when it isn't changed, so the entry keeps its place on the timeline", async () => {
    const calls = setup();
    fireEvent.change(screen.getByLabelText(/^Description/), { target: { value: 'Called Dana about the renewal' } });
    save();

    await waitFor(() => expect(patched(calls)).toBeDefined());
    expect(patched(calls)).toMatchObject({ description: 'Called Dana about the renewal' });
    expect(patched(calls)).not.toHaveProperty('occurred_at');
  });

  it('sends a time changed by hand', async () => {
    const calls = setup();
    fireEvent.change(screen.getByLabelText(/^When/), { target: { value: '2026-11-29T09:15' } });
    save();

    await waitFor(() =>
      expect(patched(calls)).toMatchObject({ occurred_at: new Date(2026, 10, 29, 9, 15).toISOString() }),
    );
  });

  it('says next to "When" that it can\'t be empty, rather than keeping the old time', async () => {
    const calls = setup();
    fireEvent.change(screen.getByLabelText(/^When/), { target: { value: '' } });
    save();

    expect(await screen.findByText('Enter a valid date')).toBeVisible();
    expect(patched(calls)).toMatchObject({ occurred_at: '' });
  });
});

describe('ActivityForm follow-ups (ACT-4)', () => {
  it('offers "Follow-up done" only once there is a follow-up date, and sends it', async () => {
    const calls = setup();
    expect(screen.queryByRole('checkbox', { name: 'Follow-up done' })).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/^Follow-up date/), { target: { value: '2026-12-04' } });
    await userEvent.click(screen.getByRole('checkbox', { name: 'Follow-up done' }));
    save();

    await waitFor(() => expect(patched(calls)).toMatchObject({ follow_up_date: '2026-12-04', done: true }));
  });

  it('sends no follow-up date once it is cleared', async () => {
    const calls = mockApi({ 'PATCH /api/activities/5': (body: unknown) => ({ status: 200, body }) });
    renderWithProviders(<ActivityForm entry={{ ...entry, follow_up_date: '2026-12-04' }} onClose={vi.fn()} />);
    fireEvent.change(screen.getByLabelText(/^Follow-up date/), { target: { value: '' } });
    save();

    await waitFor(() => expect(patched(calls)).toMatchObject({ follow_up_date: null }));
  });
});

describe('ActivityForm Cancel', () => {
  it('closes without saving', async () => {
    const calls = mockApi({});
    const onClose = vi.fn();
    renderWithProviders(<ActivityForm entry={entry} onClose={onClose} />);

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(onClose).toHaveBeenCalled();
    expect(calls).toEqual([]);
  });
});

describe('ActivityForm while saving', () => {
  it("can't be closed until the save has finished, so a failure is still shown (UI-4)", async () => {
    const answer = holdApi(/^\/api\/activities\/5$/);
    const onClose = vi.fn();
    renderWithProviders(<ActivityForm entry={entry} onClose={onClose} />);
    fireEvent.change(screen.getByLabelText(/^Description/), { target: { value: 'Called Dana about the renewal' } });
    save();
    expect(await screen.findByRole('button', { name: 'Saving…' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();

    await userEvent.keyboard('{Escape}');
    expect(onClose).not.toHaveBeenCalled();

    await answer('/api/activities/5', 500);
    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong on the server');
    expect(onClose).not.toHaveBeenCalled();
  });
});
