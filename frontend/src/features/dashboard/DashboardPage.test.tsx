import { screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Entry } from '../activities/queries';
import { holdApi, mockApi, renderWithProviders } from '../../test/render';
import { DashboardPage } from './DashboardPage';
import type { Dashboard } from './queries';

const month = (first: string, count: number, value: number) => ({ month: first, count, value });

function entry(fields: Partial<Entry> & Pick<Entry, 'id' | 'description'>): Entry {
  return {
    type: 'call',
    occurred_at: '2026-12-01T17:30:00Z',
    follow_up_date: null,
    done: false,
    automatic: false,
    contact: null,
    deal: null,
    ...fields,
  };
}

const dashboard: Dashboard = {
  today: '2026-12-02',
  open_pipeline: { count: 7, value: 182_500, expected_revenue: 61_250 },
  by_stage: [
    { stage: 'new', count: 3, value: 45_000, expected_revenue: 4_500 },
    { stage: 'qualified', count: 2, value: 62_500, expected_revenue: 15_625 },
    { stage: 'proposal', count: 0, value: 0, expected_revenue: 0 },
    { stage: 'negotiation', count: 2, value: 75_000, expected_revenue: 41_125 },
  ],
  won_this_month: month('2026-12-01', 1, 18_500),
  won_last_month: month('2026-11-01', 3, 41_000),
  follow_up_counts: { overdue: 1, due_today: 2 },
  won_by_month: [month('2026-11-01', 3, 41_000), month('2026-12-01', 1, 18_500)],
  funnel: [
    { stage: 'new', count: 20, value: 400_000, share: 100 },
    { stage: 'qualified', count: 12, value: 260_000, share: 65 },
    { stage: 'proposal', count: 7, value: 150_000, share: 38 },
    { stage: 'negotiation', count: 4, value: 90_000, share: 23 },
    { stage: 'won', count: 1, value: 18_500, share: 5 },
  ],
  follow_ups: [
    entry({
      id: 11,
      description: 'Send the revised quote',
      follow_up_date: '2026-11-28',
      deal: { id: 4, name: 'Website redesign' },
    }),
    entry({
      id: 12,
      description: 'Check in about the pilot',
      follow_up_date: '2026-12-02',
      contact: { id: 9, name: 'Dana Ortiz' },
    }),
  ],
  recent: [
    entry({
      id: 21,
      type: 'stage_change',
      description: 'Moved from Negotiation to Won',
      automatic: true,
      deal: { id: 4, name: 'Website redesign' },
    }),
    entry({ id: 22, type: 'note', description: 'Prefers email', contact: { id: 9, name: 'Dana Ortiz' } }),
  ],
};

function openDashboard(body: Dashboard = dashboard) {
  mockApi({ 'GET /api/dashboard': body });
  renderWithProviders(<DashboardPage />);
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('DashboardPage', () => {
  it('says the dashboard is loading until the figures arrive', async () => {
    const answer = holdApi(/^\/api\/dashboard$/);
    renderWithProviders(<DashboardPage />);
    expect(screen.getByText('Loading the dashboard…')).toBeInTheDocument();

    await answer('/api/dashboard', 200, dashboard);

    expect(await screen.findByText('Wednesday, December 2, 2026')).toBeInTheDocument();
    expect(screen.queryByText('Loading the dashboard…')).not.toBeInTheDocument();
  });

  it("says why when the dashboard can't be loaded", async () => {
    mockApi({ 'GET /api/dashboard': () => ({ status: 500, body: { message: 'The database is locked' } }) });
    renderWithProviders(<DashboardPage />);

    expect(await screen.findByRole('alert')).toHaveTextContent('The database is locked');
  });

  it('shows the open pipeline, its expected revenue and each open stage', async () => {
    openDashboard();

    const pipeline = await screen.findByRole('region', { name: 'Open pipeline' });
    expect(within(pipeline).getByTestId('open-pipeline')).toHaveTextContent('$182,500');
    expect(pipeline).toHaveTextContent('7 open deals');
    expect(within(pipeline).getByTestId('expected-revenue')).toHaveTextContent('$61,250');
    expect(within(pipeline).getByText('Negotiation').closest('div')).toHaveTextContent(
      'Negotiation2$75,000$41,125 expected',
    );
    expect(within(pipeline).getByText('Proposal').closest('div')).toHaveTextContent('Proposal0$0$0 expected');
  });

  it('splits the stage bar between the stages that hold value', async () => {
    openDashboard();

    const bar = await screen.findByRole('img', { name: 'Open pipeline by stage' });
    expect(within(bar).getByTitle('New: $45,000 in 3 deals, $4,500 expected')).toBeInTheDocument();
    expect(within(bar).getByTitle('Qualified: $62,500 in 2 deals, $15,625 expected')).toBeInTheDocument();
    expect(within(bar).getByTitle('Negotiation: $75,000 in 2 deals, $41,125 expected')).toBeInTheDocument();
    expect(within(bar).queryByTitle(/^Proposal/)).not.toBeInTheDocument();
  });

  it('shows what was won this month against last month, and how many follow-ups are overdue', async () => {
    openDashboard();

    const won = await screen.findByRole('region', { name: 'Won this month' });
    expect(won).toHaveTextContent('$18,500');
    expect(won).toHaveTextContent('1 deal, $41,000 last month');
    const overdue = screen.getByRole('region', { name: 'Overdue follow-ups' });
    expect(within(overdue).getByTestId('overdue-count')).toHaveTextContent('1');
    expect(overdue).toHaveTextContent('2 more due today');
  });

  it('titles each chart and lists the funnel steps', async () => {
    openDashboard();

    for (const title of ['Revenue won', 'Sales funnel', 'Deals won'])
      expect(await screen.findByRole('heading', { name: title })).toBeInTheDocument();
    const funnel = screen.getByRole('region', { name: 'Sales funnel' });
    const steps = within(funnel).getAllByRole('listitem');
    expect(steps).toHaveLength(5);
    expect(steps[4]).toHaveTextContent('Won$18,5001 deal, 5%');
  });

  it('lists the follow-ups to do, grouped by when they are due', async () => {
    openDashboard();

    const followUps = await screen.findByRole('region', { name: 'Follow-ups' });
    expect(followUps).toHaveTextContent('2 to do');
    const overdue = within(followUps).getByRole('region', { name: /^Overdue/ });
    expect(within(overdue).getByRole('checkbox', { name: /Send the revised quote/ })).toBeInTheDocument();
    expect(within(overdue).getByRole('link', { name: 'Website redesign' })).toHaveAttribute('href', '/deals/4');
    const today = within(followUps).getByRole('region', { name: /^Today/ });
    expect(within(today).getByRole('checkbox', { name: /Check in about the pilot/ })).toBeInTheDocument();
  });

  it('lists recent activity, each linking to its deal or contact', async () => {
    openDashboard();

    const recent = await screen.findByRole('list', { name: 'Recent activity' });
    const [won, note] = within(recent).getAllByRole('listitem');
    expect(won).toHaveTextContent('Moved from Negotiation to Won');
    expect(won).toHaveTextContent('on Website redesign, Dec 1, 2026, 9:30 AM');
    expect(within(won).getByRole('link', { name: 'Website redesign' })).toHaveAttribute('href', '/deals/4');
    expect(note).toHaveTextContent('Prefers email');
    expect(within(note).getByRole('link', { name: 'Dana Ortiz' })).toHaveAttribute('href', '/contacts/9');
  });

  it('says so when nothing has been logged yet', async () => {
    openDashboard({ ...dashboard, follow_ups: [], recent: [] });

    expect(await screen.findByText('Nothing logged yet.')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Follow-ups' })).toHaveTextContent('0 to do');
    expect(screen.getByText('No follow-ups to do.')).toBeInTheDocument();
  });
});
