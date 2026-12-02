import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockApi, renderWithProviders } from '../../test/render';
import { FollowUpList } from './FollowUpList';
import type { Entry } from './queries';

const today = '2026-12-01';

function followUp(id: number, description: string, follow_up_date: string | null, fields: Partial<Entry> = {}): Entry {
  return {
    id,
    type: 'call',
    description,
    occurred_at: '2026-11-20T17:00:00Z',
    follow_up_date,
    done: false,
    automatic: false,
    contact: null,
    deal: null,
    ...fields,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('FollowUpList (DASH-6)', () => {
  it('groups follow-ups as Overdue, Today, Next 7 days and Later, with a count for each', () => {
    renderWithProviders(
      <FollowUpList
        today={today}
        followUps={[
          followUp(1, 'Send the contract', '2026-11-28', { deal: { id: 7, name: 'Website redesign' } }),
          followUp(2, 'Book the demo', today, { contact: { id: 3, name: 'Dana Ortiz' } }),
          followUp(3, 'Check in after launch', '2026-12-08'),
          followUp(4, 'Plan the renewal', '2027-01-15'),
        ]}
      />,
    );

    const overdue = screen.getByRole('region', { name: /^Overdue/ });
    expect(within(overdue).getByRole('heading')).toHaveTextContent(/^Overdue\s*1$/);
    expect(within(overdue).getByRole('checkbox', { name: /Mark done:\s*Send the contract/ })).not.toBeChecked();
    expect(within(overdue).getByText('Nov 28, 2026')).toBeVisible();
    expect(within(overdue).getByRole('link', { name: 'Website redesign' })).toHaveAttribute('href', '/deals/7');

    const dueToday = screen.getByRole('region', { name: /^Today/ });
    expect(within(dueToday).getByRole('checkbox', { name: /Mark done:\s*Book the demo/ })).toBeVisible();
    expect(within(dueToday).getByRole('link', { name: 'Dana Ortiz' })).toHaveAttribute('href', '/contacts/3');

    expect(
      within(screen.getByRole('region', { name: /^Next 7 days/ })).getByText('Check in after launch'),
    ).toBeVisible();
    expect(within(screen.getByRole('region', { name: /^Later/ })).getByText('Plan the renewal')).toBeVisible();
  });

  it('leaves out entries that are done or have no follow-up date', () => {
    renderWithProviders(
      <FollowUpList
        today={today}
        followUps={[followUp(1, 'Send the contract', '2026-11-28', { done: true }), followUp(2, 'Called Dana', null)]}
      />,
    );

    expect(screen.getByText('No follow-ups to do.')).toBeVisible();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });

  it('saves a follow-up as done when it is ticked (ACT-4)', async () => {
    const contract = followUp(1, 'Send the contract', '2026-11-28');
    const calls = mockApi({ 'PATCH /api/activities/1': { ...contract, done: true } });
    renderWithProviders(<FollowUpList today={today} followUps={[contract]} />);

    await userEvent.click(screen.getByRole('checkbox', { name: /Mark done:\s*Send the contract/ }));

    await waitFor(() =>
      expect(calls).toContainEqual({ method: 'PATCH', path: '/api/activities/1', body: { done: true } }),
    );
  });
});
