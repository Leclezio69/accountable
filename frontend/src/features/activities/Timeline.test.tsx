import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Toaster } from 'sonner';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { addDays, todayString } from '../../lib/dates';
import { mockApi, renderWithProviders } from '../../test/render';
import type { Entry } from './queries';
import { Timeline } from './Timeline';
import type { Here } from './Where';

const today = todayString();

function entry(id: number, fields: Partial<Entry> = {}): Entry {
  return {
    id,
    type: 'note',
    description: `Entry ${id}`,
    occurred_at: '2026-11-30T15:30:00Z',
    follow_up_date: null,
    done: false,
    automatic: false,
    contact: null,
    deal: null,
    ...fields,
  };
}

const dana = { id: 3, name: 'Dana Ortiz' };
const website = { id: 7, name: 'Website redesign' };

function setup(
  entries: Entry[] | ((body: unknown) => { status: number; body?: unknown }),
  routes: Record<string, unknown> = {},
  { owner = 'deals', here = { deal: 7 } }: { owner?: 'organizations' | 'deals'; here?: Here } = {},
) {
  const calls = mockApi({ [`GET /api/${owner}/7/timeline`]: entries, ...routes });
  renderWithProviders(
    <>
      <Timeline owner={owner} id={7} here={here} />
      <Toaster />
    </>,
  );
  return calls;
}

const timeline = () => screen.findByRole('list', { name: 'Timeline' });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Timeline (ACT-2)', () => {
  it('says it is loading, then shows each entry with its type and where it was logged', async () => {
    setup(
      [
        entry(1, { type: 'call', description: 'Called Dana about pricing', contact: dana, deal: website }),
        entry(2, { type: 'email', description: 'Sent the proposal', contact: dana }),
        entry(3, { type: 'stage_change', description: 'Moved to Proposal', deal: website, automatic: true }),
      ],
      {},
      { owner: 'organizations', here: {} },
    );
    expect(screen.getByText('Loading the timeline…')).toBeVisible();

    const [call, email, stageChange] = within(await timeline()).getAllByRole('listitem');
    expect(call).toHaveTextContent('Call:');
    expect(call).toHaveTextContent('Called Dana about pricing');
    expect(within(call).getByRole('link', { name: 'Website redesign' })).toHaveAttribute('href', '/deals/7');
    expect(email).toHaveTextContent('Email:');
    expect(within(email).getByRole('link', { name: 'Dana Ortiz' })).toHaveAttribute('href', '/contacts/3');
    expect(stageChange).toHaveTextContent('Stage change:');
  });

  it("doesn't say where an entry was logged when it's this page's record", async () => {
    setup([entry(1, { description: 'Kickoff notes', deal: website }), entry(2, { contact: dana, deal: website })]);

    const [onThisDeal, withDana] = within(await timeline()).getAllByRole('listitem');
    expect(within(onThisDeal).queryByRole('link')).not.toBeInTheDocument();
    expect(within(withDana).getByRole('link', { name: 'Dana Ortiz' })).toBeVisible();
  });

  it('says when nothing has been logged yet', async () => {
    setup([]);
    expect(await screen.findByText('Nothing logged yet.')).toBeVisible();
  });

  it("says why the timeline couldn't load", async () => {
    setup(() => ({ status: 500, body: { message: 'Something went wrong on the server' } }));
    expect(await screen.findByText('Something went wrong on the server')).toBeVisible();
  });

  it("doesn't offer Edit or Delete on stage changes and new customers (STG-7)", async () => {
    setup([
      entry(1, { type: 'stage_change', description: 'Moved to Won', automatic: true }),
      entry(2, { type: 'became_customer', description: 'Dana Ortiz became a customer', automatic: true }),
    ]);

    await timeline();
    expect(screen.getByText('New customer:')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Edit activity/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Delete activity/ })).not.toBeInTheDocument();
  });
});

describe('Timeline follow-ups (ACT-4)', () => {
  it('marks follow-ups that are overdue or due today', async () => {
    setup([
      entry(1, { description: 'Send the contract', follow_up_date: addDays(today, -2) }),
      entry(2, { description: 'Book the demo', follow_up_date: today }),
      entry(3, { description: 'Check in after launch', follow_up_date: addDays(today, 5) }),
      entry(4, { description: 'Send the invoice', follow_up_date: addDays(today, -5), done: true }),
    ]);

    const [overdue, dueToday, upcoming, done] = within(await timeline()).getAllByRole('listitem');
    expect(overdue).toHaveTextContent('Overdue');
    expect(dueToday).toHaveTextContent('Due today');
    expect(upcoming).toHaveTextContent('Follow up');
    expect(upcoming).not.toHaveTextContent(/Overdue|Due today/);
    expect(done).not.toHaveTextContent('Overdue');
    expect(within(done).getByRole('checkbox', { name: 'Mark done: Send the invoice' })).toBeChecked();
  });

  it('saves a follow-up as done when it is ticked', async () => {
    let followUp = entry(1, { description: 'Send the contract', follow_up_date: addDays(today, -2) });
    const calls = setup(() => ({ status: 200, body: [followUp] }), {
      'PATCH /api/activities/1': (body: unknown) => {
        followUp = { ...followUp, ...(body as Partial<Entry>) };
        return { status: 200, body: followUp };
      },
    });

    await userEvent.click(await screen.findByRole('checkbox', { name: 'Mark done: Send the contract' }));

    await waitFor(() => expect(screen.getByRole('checkbox', { name: 'Mark done: Send the contract' })).toBeChecked());
    expect(calls).toContainEqual({ method: 'PATCH', path: '/api/activities/1', body: { done: true } });
    expect(screen.queryByText(/Overdue/)).not.toBeInTheDocument();
  });

  it('puts the tick back and says why when it fails to save', async () => {
    const followUp = entry(1, { description: 'Send the contract', follow_up_date: addDays(today, -2) });
    setup([followUp], {
      'PATCH /api/activities/1': () => ({ status: 500, body: { message: 'Something went wrong on the server' } }),
    });

    await userEvent.click(await screen.findByRole('checkbox', { name: 'Mark done: Send the contract' }));

    expect(
      await screen.findByText('Couldn\'t update "Send the contract". Something went wrong on the server'),
    ).toBeVisible();
    expect(screen.getByRole('checkbox', { name: 'Mark done: Send the contract' })).not.toBeChecked();
  });
});

describe('Timeline Edit and Delete (ACT-3)', () => {
  const called = entry(5, { type: 'call', description: 'Called Dana' });

  it('edits an activity in a dialog and closes it once saved', async () => {
    const calls = setup([called], { 'PATCH /api/activities/5': { ...called, description: 'Called Dana again' } });

    await userEvent.click(await screen.findByRole('button', { name: 'Edit activity: Called Dana' }));
    const dialog = screen.getByRole('dialog', { name: 'Edit activity' });
    const description = within(dialog).getByLabelText(/^Description/);
    await userEvent.clear(description);
    await userEvent.type(description, 'Called Dana again');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByText('Activity saved')).toBeVisible();
    expect(screen.queryByRole('dialog', { name: 'Edit activity' })).not.toBeInTheDocument();
    expect(calls.find((c) => c.method === 'PATCH')?.body).toMatchObject({
      type: 'call',
      description: 'Called Dana again',
    });
  });

  it('closes the edit dialog on Cancel without saving', async () => {
    const calls = setup([called]);

    await userEvent.click(await screen.findByRole('button', { name: 'Edit activity: Called Dana' }));
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('dialog', { name: 'Edit activity' })).not.toBeInTheDocument();
    expect(calls.some((c) => c.method === 'PATCH')).toBe(false);
  });

  it('deletes an activity once confirmed', async () => {
    const calls = setup([called], { 'DELETE /api/activities/5': () => ({ status: 204 }) });

    await userEvent.click(await screen.findByRole('button', { name: 'Delete activity: Called Dana' }));
    const confirm = screen.getByRole('alertdialog', { name: 'Delete activity' });
    expect(confirm).toHaveTextContent('"Called Dana" will be deleted. Nothing else is deleted.');
    await userEvent.click(within(confirm).getByRole('button', { name: 'Delete activity' }));

    expect(await screen.findByText('Activity deleted')).toBeVisible();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(calls).toContainEqual({ method: 'DELETE', path: '/api/activities/5', body: undefined });
  });

  it('keeps the confirmation open and says why when the delete fails (UI-4)', async () => {
    setup([called], {
      'DELETE /api/activities/5': () => ({ status: 500, body: { message: 'Something went wrong on the server' } }),
    });

    await userEvent.click(await screen.findByRole('button', { name: 'Delete activity: Called Dana' }));
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Delete activity' }));

    expect(await screen.findByText('Something went wrong on the server')).toBeVisible();
    expect(screen.getByRole('alertdialog', { name: 'Delete activity' })).toBeVisible();
  });

  it('deletes nothing when the confirmation is cancelled', async () => {
    const calls = setup([called]);

    await userEvent.click(await screen.findByRole('button', { name: 'Delete activity: Called Dana' }));
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(calls.some((c) => c.method === 'DELETE')).toBe(false);
  });
});
