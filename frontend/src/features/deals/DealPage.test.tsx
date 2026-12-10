import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockApi, renderWithProviders } from '../../test/render';
import { DealPage } from './DealPage';
import type { Deal } from './queries';

const deal: Deal = {
  id: 7,
  name: 'Route planning license',
  organization_id: 1,
  organization_name: 'Brightpath Logistics',
  main_contact_id: 1,
  main_contact_name: 'Dana Ortiz',
  stage: 'proposal',
  value: 74000,
  probability: 60,
  expected_revenue: 44400,
  close_date: '2026-10-15',
  late: false,
  position: 0,
  furthest_stage: 'negotiation',
};

function setup(routes: Record<string, unknown> = {}, path = '/deals/7') {
  const calls = mockApi({
    'GET /api/deals/7': deal,
    'GET /api/deals/7/timeline': [],
    'GET /api/organizations': [],
    'GET /api/contacts': [],
    ...routes,
  });
  renderWithProviders(
    <Routes>
      <Route path="/deals/:id" element={<DealPage />} />
      <Route path="/deals" element={<h1>All deals</h1>} />
    </Routes>,
    { path },
  );
  return calls;
}

const fact = (term: string) => screen.getAllByText(term, { selector: 'dt' })[0].nextElementSibling as HTMLElement;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('DealPage', () => {
  it('shows the deal, its money, its links and its timeline', async () => {
    setup();
    expect(screen.getByText('Loading…')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Dark mode' })).toBeInTheDocument();

    expect(await screen.findByRole('heading', { level: 1, name: 'Route planning license' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Deals' })).toHaveAttribute('href', '/deals');
    expect(within(fact('Organization')).getByRole('link', { name: 'Brightpath Logistics' })).toHaveAttribute(
      'href',
      '/organizations/1',
    );
    expect(within(fact('Main contact')).getByRole('link', { name: 'Dana Ortiz' })).toHaveAttribute(
      'href',
      '/contacts/1',
    );
    expect(fact('Value')).toHaveTextContent('$74,000');
    expect(fact('Probability')).toHaveTextContent('60%');
    expect(fact('Expected revenue')).toHaveTextContent('$44,400');
    expect(fact('Close date')).toHaveTextContent('Oct 15, 2026');
    expect(fact('Furthest stage reached')).toHaveTextContent('Negotiation');
    expect(screen.queryByText('Late')).not.toBeInTheDocument();
    expect(await screen.findByText('Nothing logged yet.')).toBeInTheDocument();
  });

  it('marks a late deal and says how to resolve it, and shows None without a main contact', async () => {
    setup({ 'GET /api/deals/7': { ...deal, late: true, main_contact_id: null, main_contact_name: null } });
    await screen.findByRole('heading', { level: 1, name: 'Route planning license' });
    expect(screen.getByText('Late')).toBeInTheDocument();
    expect(screen.getByText(/This deal is past its close date/)).toBeInTheDocument();
    expect(fact('Main contact')).toHaveTextContent('None');
  });

  it('says the deal does not exist for an id that is not a number', () => {
    setup({}, '/deals/abc');
    expect(screen.getByRole('heading', { name: 'Not found' })).toBeInTheDocument();
    expect(screen.getByText("That deal doesn't exist. It may have been deleted.")).toBeInTheDocument();
  });

  it('says the deal does not exist when the server cannot find it', async () => {
    setup({ 'GET /api/deals/7': () => ({ status: 404, body: { message: 'Deal not found' } }) });
    expect(await screen.findByRole('heading', { name: 'Not found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to deals' })).toHaveAttribute('href', '/deals');
  });

  it('says what went wrong when the deal cannot be loaded', async () => {
    setup({ 'GET /api/deals/7': () => ({ status: 503, body: { message: 'The database is busy. Try again.' } }) });
    expect(await screen.findByRole('alert')).toHaveTextContent('The database is busy. Try again.');
    expect(screen.getByRole('button', { name: 'Dark mode' })).toBeInTheDocument();
  });

  it('has the mode toggle after Edit and Delete', async () => {
    setup();
    const title = await screen.findByRole('heading', { level: 1, name: 'Route planning license' });
    const buttons = within(title.closest('header')!).getAllByRole('button');
    expect(buttons.map((button) => button.getAttribute('aria-label') ?? button.textContent)).toEqual([
      'Edit',
      'Delete',
      'Dark mode',
    ]);
  });

  it('opens the deal form filled in from Edit', async () => {
    setup();
    await userEvent.click(await screen.findByRole('button', { name: 'Edit' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Edit deal' }));
    expect(dialog.getByLabelText(/^Name/)).toHaveValue('Route planning license');

    await userEvent.click(dialog.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('goes back to the deals list once the deal is deleted', async () => {
    const calls = setup({
      'GET /api/deals/7/impact': { activities: 0 },
      'DELETE /api/deals/7': () => ({ status: 204 }),
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Delete' }));
    const dialog = within(screen.getByRole('alertdialog', { name: 'Delete deal' }));
    expect(
      await dialog.findByText('Route planning license will be deleted. Nothing else is deleted.'),
    ).toBeInTheDocument();

    await userEvent.click(dialog.getByRole('button', { name: 'Delete deal' }));
    expect(await screen.findByRole('heading', { name: 'All deals' })).toBeInTheDocument();
    expect(calls.filter((c) => c.method === 'DELETE').map((c) => c.path)).toEqual(['/api/deals/7']);
  });

  it('keeps the dialog open and says why when the delete fails, and Cancel closes it', async () => {
    setup({
      'GET /api/deals/7/impact': { activities: 1 },
      'DELETE /api/deals/7': () => ({ status: 409, body: { message: 'The deal was changed. Reload and try again.' } }),
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Delete' }));
    const dialog = within(screen.getByRole('alertdialog', { name: 'Delete deal' }));
    await dialog.findByText('Route planning license will be deleted. This also deletes 1 activity.');

    await userEvent.click(dialog.getByRole('button', { name: 'Delete deal' }));
    expect(await dialog.findByRole('alert')).toHaveTextContent('The deal was changed. Reload and try again.');
    expect(screen.queryByRole('heading', { name: 'All deals' })).not.toBeInTheDocument();

    await userEvent.click(dialog.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(screen.getByRole('heading', { level: 1, name: 'Route planning license' })).toBeInTheDocument();
  });

  it('says so when it cannot check what else a delete affects', async () => {
    setup({
      'GET /api/deals/7/impact': () => ({ status: 503, body: { message: 'The database is busy. Try again.' } }),
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Delete' }));
    const dialog = within(screen.getByRole('alertdialog', { name: 'Delete deal' }));
    expect(await dialog.findByRole('alert')).toHaveTextContent('The database is busy. Try again.');
    expect(dialog.getByText(/Checking what else this affects/)).toBeInTheDocument();
    expect(dialog.getByRole('button', { name: 'Delete deal' })).toBeDisabled();
  });
});
