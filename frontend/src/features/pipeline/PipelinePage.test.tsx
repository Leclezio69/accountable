import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Stage } from '../../lib/stages';
import { mockApi, renderWithProviders } from '../../test/render';
import type { Deal } from '../deals/queries';
import { PipelinePage } from './PipelinePage';

function deal(id: number, name: string, stage: Stage, overrides: Partial<Deal> = {}): Deal {
  return {
    id,
    name,
    organization_id: 1,
    organization_name: 'Brightpath Logistics',
    main_contact_id: null,
    main_contact_name: null,
    stage,
    value: 10_000,
    probability: 10,
    expected_revenue: 1_000,
    close_date: '2026-12-29',
    late: false,
    position: 0,
    furthest_stage: stage,
    ...overrides,
  };
}

const deals = [
  deal(1, 'Fleet tracking pilot', 'new', { organization_name: 'Kestrel Media' }),
  deal(2, 'Route planning license', 'proposal', { value: 20_000, probability: 50, expected_revenue: 10_000 }),
  deal(3, 'Depot rollout', 'proposal', {
    value: 5_000,
    probability: 50,
    expected_revenue: 2_500,
    position: 1,
    close_date: '2026-11-20',
    late: true,
  }),
  deal(4, 'Warehouse sensors', 'won', { value: 40_000, probability: 100, close_date: '2026-11-20' }),
  deal(5, 'Old renewal', 'lost', { value: 8_000, probability: 0, close_date: '2026-03-02' }),
];

function setup(routes: Record<string, unknown> = { 'GET /api/deals': deals }) {
  const calls = mockApi(routes);
  renderWithProviders(
    <Routes>
      <Route path="/pipeline" element={<PipelinePage />} />
      <Route path="/deals/:id" element={<p>Deal page</p>} />
    </Routes>,
    { path: '/pipeline' },
  );
  return calls;
}

const column = (name: string) => screen.getByRole('region', { name });
const cards = (name: string) => within(screen.getByRole('list', { name: `${name} deals` })).queryAllByRole('listitem');

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 1, 9, 0));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('PipelinePage', () => {
  it('says the pipeline is loading, then shows the open pipeline in the header', async () => {
    setup();
    expect(screen.getByText('Loading the pipeline…')).toBeInTheDocument();

    const header = await screen.findByLabelText('Open pipeline');
    expect(within(header).getByTestId('board-value')).toHaveTextContent('$35,000');
    expect(within(header).getByTestId('board-expected')).toHaveTextContent('$13,500');
    expect(within(header).getByTestId('board-count')).toHaveTextContent('3');
    expect(screen.queryByText('Loading the pipeline…')).not.toBeInTheDocument();
  });

  it("shows each column's count, value and expected revenue", async () => {
    setup();
    const proposal = await screen.findByRole('region', { name: 'Proposal' });
    expect(within(proposal).getByRole('heading', { name: 'Proposal' })).toBeInTheDocument();
    expect(within(proposal).getByLabelText('2 deals')).toHaveTextContent('2');
    expect(within(proposal).getByTestId('column-value')).toHaveTextContent('$25,000');
    expect(within(proposal).getByTestId('column-expected')).toHaveTextContent('$12,500');
    expect(within(column('Qualified')).getByLabelText('0 deals')).toBeInTheDocument();
  });

  it('shows the six stages, with Won and Lost holding only deals closed in the last 90 days', async () => {
    setup();
    await screen.findByRole('region', { name: 'Won' });
    const names = screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent);
    expect(names).toEqual(['New', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost']);

    expect(within(column('Won')).getByText('Closed in the last 90 days')).toBeInTheDocument();
    expect(within(column('Lost')).getByText('Closed in the last 90 days')).toBeInTheDocument();
    expect(within(column('Proposal')).queryByText('Closed in the last 90 days')).not.toBeInTheDocument();
    expect(cards('Won')).toHaveLength(1);
    expect(cards('Lost')).toHaveLength(0);
    expect(screen.queryByText('Old renewal')).not.toBeInTheDocument();
  });

  it('lists the cards of a column top first', async () => {
    setup();
    await screen.findByRole('region', { name: 'Proposal' });
    expect(cards('Proposal').map((card) => within(card).getByRole('link').textContent)).toEqual([
      'Route planning license Brightpath Logistics',
      'Depot rollout Brightpath Logistics',
    ]);
  });

  it("shows a card's value, name, organization, close date and probability, and Late when it's late", async () => {
    setup();
    await screen.findByRole('region', { name: 'Proposal' });
    const [onTime, late] = cards('Proposal');
    expect(onTime).toHaveTextContent('$20,000');
    expect(within(onTime).getByRole('link', { name: /Route planning license/ })).toHaveTextContent(
      'Brightpath Logistics',
    );
    expect(onTime).toHaveTextContent('Dec 29, 2026');
    expect(within(onTime).getByLabelText('Probability of close 50%')).toBeInTheDocument();
    expect(within(onTime).queryByText('Late')).not.toBeInTheDocument();

    expect(late).toHaveTextContent('$5,000');
    expect(late).toHaveTextContent('Nov 20, 2026');
    expect(within(late).getByText('Late')).toBeInTheDocument();
  });

  it("opens the deal from its card's link", async () => {
    setup();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('link', { name: /Fleet tracking pilot/ }));
    expect(screen.getByText('Deal page')).toBeInTheDocument();
  });

  it("says why when the pipeline can't be loaded", async () => {
    setup({ 'GET /api/deals': () => ({ status: 503, body: { message: 'The database is busy, try again.' } }) });
    expect(await screen.findByRole('alert')).toHaveTextContent('The database is busy, try again.');
    expect(screen.queryByLabelText('Open pipeline')).not.toBeInTheDocument();
  });

  it("opens the deal form at a column's stage from its Add deal button, and closes it", async () => {
    setup({ 'GET /api/deals': deals, 'GET /api/organizations': [], 'GET /api/contacts': [] });
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Add deal in Negotiation' }));

    const dialog = screen.getByRole('dialog', { name: 'Add deal' });
    expect(within(dialog).getByLabelText(/^Stage/)).toHaveValue('negotiation');
    expect(within(dialog).getByLabelText('Probability of close (%)')).toHaveValue(75);

    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
