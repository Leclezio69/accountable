import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockApi, renderWithProviders } from '../../test/render';
import { DealsPage } from './DealsPage';
import type { Deal } from './queries';

const deal = (fields: Partial<Deal> & Pick<Deal, 'id' | 'name'>): Deal => ({
  organization_id: 1,
  organization_name: 'Brightpath Logistics',
  main_contact_id: null,
  main_contact_name: null,
  stage: 'new',
  value: 10000,
  probability: 10,
  expected_revenue: 1000,
  close_date: '2026-12-20',
  late: false,
  position: 0,
  furthest_stage: 'new',
  ...fields,
});

const deals = [
  deal({
    id: 7,
    name: 'Route planning license',
    main_contact_id: 1,
    main_contact_name: 'Dana Ortiz',
    stage: 'proposal',
    value: 74000,
    probability: 60,
    expected_revenue: 44400,
    close_date: '2026-10-15',
    late: true,
  }),
  deal({
    id: 8,
    name: 'Ad campaign',
    organization_id: 2,
    organization_name: 'Kestrel Media',
    main_contact_id: 3,
    main_contact_name: 'Theo Nakamura',
    stage: 'negotiation',
    expected_revenue: 30000,
  }),
  deal({ id: 9, name: 'Warehouse sensors', stage: 'new' }),
];

function setup(routes: Record<string, unknown> = {}) {
  const calls = mockApi({
    'GET /api/deals': deals,
    'GET /api/organizations': [],
    'GET /api/contacts': [],
    ...routes,
  });
  renderWithProviders(<DealsPage />);
  return calls;
}

const rowFor = (name: string) => screen.getByRole('link', { name }).closest('tr')!;
const dealNames = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('link')[0].textContent);

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('DealsPage', () => {
  it('lists each deal with its organization, main contact, stage, money and close date', async () => {
    setup();
    expect(screen.getByText('Loading deals…')).toBeInTheDocument();

    const row = within(await waitFor(() => rowFor('Route planning license')));
    expect(screen.getByText('3')).toBeInTheDocument();
    expect(row.getByRole('link', { name: 'Route planning license' })).toHaveAttribute('href', '/deals/7');
    expect(row.getByRole('link', { name: 'Brightpath Logistics' })).toHaveAttribute('href', '/organizations/1');
    expect(row.getByRole('link', { name: 'Dana Ortiz' })).toHaveAttribute('href', '/contacts/1');
    expect(row.getByText('Proposal')).toBeInTheDocument();
    expect(row.getByText('$74,000')).toBeInTheDocument();
    expect(row.getByText('60%')).toBeInTheDocument();
    expect(row.getByText('$44,400')).toBeInTheDocument();
    expect(row.getByText('Oct 15, 2026')).toBeInTheDocument();
    expect(row.getByText('Late')).toBeInTheDocument();

    const onTime = within(rowFor('Warehouse sensors'));
    expect(onTime.queryByText('Late')).not.toBeInTheDocument();
    expect(onTime.getAllByRole('link')).toHaveLength(2);
  });

  it('searches by organization and main contact as well as name', async () => {
    setup();
    const search = await screen.findByRole('searchbox', { name: 'Search deals' });

    await userEvent.type(search, 'kestrel');
    expect(dealNames()).toEqual(['Ad campaign']);

    await userEvent.clear(search);
    await userEvent.type(search, 'dana');
    expect(dealNames()).toEqual(['Route planning license']);
  });

  it('sorts by stage in pipeline order, and by close date', async () => {
    setup();
    await screen.findByRole('link', { name: 'Ad campaign' });

    await userEvent.click(screen.getByRole('button', { name: 'Stage' }));
    expect(dealNames()).toEqual(['Warehouse sensors', 'Route planning license', 'Ad campaign']);

    await userEvent.click(screen.getByRole('button', { name: 'Close date' }));
    expect(dealNames()).toEqual(['Route planning license', 'Ad campaign', 'Warehouse sensors']);

    await userEvent.click(screen.getByRole('button', { name: 'Expected revenue' }));
    expect(dealNames()).toEqual(['Warehouse sensors', 'Ad campaign', 'Route planning license']);

    await userEvent.click(screen.getByRole('button', { name: 'Probability' }));
    await userEvent.click(screen.getByRole('button', { name: 'Value' }));
    expect(dealNames()[2]).toBe('Route planning license');
  });

  it('says what went wrong when the deals cannot be loaded', async () => {
    setup({ 'GET /api/deals': () => ({ status: 503, body: { message: 'The database is busy. Try again.' } }) });
    expect(await screen.findByRole('alert')).toHaveTextContent('The database is busy. Try again.');
  });

  it('opens the deal form from Add deal, and from the empty table', async () => {
    setup({ 'GET /api/deals': [] });
    await userEvent.click(await screen.findByRole('button', { name: 'Add the first deal' }));
    expect(screen.getByRole('dialog', { name: 'Add deal' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Add deal' }));
    expect(screen.getByRole('dialog', { name: 'Add deal' })).toBeInTheDocument();
  });

  it("opens a deal's form filled in from Edit", async () => {
    setup();
    await userEvent.click(await screen.findByRole('button', { name: 'Edit Ad campaign' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Edit deal' }));
    expect(dialog.getByLabelText(/^Name/)).toHaveValue('Ad campaign');

    await userEvent.click(dialog.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('deletes a deal after saying how many activities go with it', async () => {
    const calls = setup({
      'GET /api/deals/8/impact': { activities: 3 },
      'DELETE /api/deals/8': () => ({ status: 204 }),
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Delete Ad campaign' }));
    const dialog = within(screen.getByRole('alertdialog', { name: 'Delete deal' }));
    expect(await dialog.findByText('Ad campaign will be deleted. This also deletes 3 activities.')).toBeInTheDocument();

    await userEvent.click(dialog.getByRole('button', { name: 'Delete deal' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(calls.some((c) => c.method === 'DELETE' && c.path === '/api/deals/8')).toBe(true);
  });
});
