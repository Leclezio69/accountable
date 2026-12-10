import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockApi, renderWithProviders } from '../../test/render';
import type { Contact } from '../contacts/queries';
import type { Deal } from '../deals/queries';
import { OrganizationPage } from './OrganizationPage';
import type { OrganizationDetail } from './queries';

const dana: Contact = {
  id: 7,
  name: 'Dana Ortiz',
  email: 'dana@brightpath.example',
  phone: null,
  job_title: 'Head of Operations',
  organization_id: 1,
  organization_name: 'Brightpath Logistics',
  status: 'qualified',
};
const license: Deal = {
  id: 4,
  name: 'Route planning license',
  organization_id: 1,
  organization_name: 'Brightpath Logistics',
  main_contact_id: 7,
  main_contact_name: 'Dana Ortiz',
  stage: 'proposal',
  value: 74000,
  probability: 60,
  expected_revenue: 44400,
  close_date: '2026-10-15',
  late: true,
  position: 0,
  furthest_stage: 'proposal',
};
const brightpath: OrganizationDetail = {
  id: 1,
  name: 'Brightpath Logistics',
  website: 'https://brightpath-logistics.example/',
  industry: 'Logistics',
  notes: 'Prefers email over calls.',
  contact_count: 1,
  open_deal_count: 1,
  open_value: 74000,
  contacts: [dana],
  deals: [license],
};
const bare: OrganizationDetail = {
  ...brightpath,
  website: null,
  industry: null,
  notes: null,
  contact_count: 0,
  open_deal_count: 0,
  open_value: 0,
  contacts: [],
  deals: [],
};

function setup(routes: Record<string, unknown>, path = '/organizations/1') {
  const calls = mockApi({
    'GET /api/organizations': [brightpath],
    'GET /api/contacts': [dana],
    'GET /api/organizations/1/timeline': [],
    ...routes,
  });
  renderWithProviders(
    <Routes>
      <Route path="/organizations/:id" element={<OrganizationPage />} />
      <Route path="/organizations" element={<h1>All organizations</h1>} />
    </Routes>,
    { path },
  );
  return calls;
}

const fact = (term: string) => screen.getByText(term, { selector: 'dt' }).nextElementSibling;
const section = (name: string) => screen.getByRole('region', { name });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('OrganizationPage', () => {
  it('shows its details, notes, contacts, deals and timeline', async () => {
    setup({ 'GET /api/organizations/1': brightpath });
    expect(screen.getByText('Loading…')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Dark mode' })).toBeInTheDocument();

    expect(await screen.findByRole('heading', { level: 1, name: 'Brightpath Logistics' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Organizations' })).toHaveAttribute('href', '/organizations');
    expect(fact('Industry')).toHaveTextContent('Logistics');
    expect(fact('Website')).toHaveTextContent('brightpath-logistics.example');
    expect(screen.getByRole('link', { name: 'brightpath-logistics.example' })).toHaveAttribute(
      'href',
      'https://brightpath-logistics.example/',
    );
    expect(fact('Contacts')).toHaveTextContent('1');
    expect(fact('Open deals')).toHaveTextContent('1');
    expect(fact('Open value')).toHaveTextContent('$74,000');

    expect(section('Notes')).toHaveTextContent('Prefers email over calls.');
    expect(within(section('Contacts')).getByRole('link', { name: 'Dana Ortiz' })).toHaveAttribute(
      'href',
      '/contacts/7',
    );
    expect(section('Contacts')).toHaveTextContent('Head of Operations');
    expect(within(section('Deals')).getByRole('link', { name: 'Route planning license' })).toHaveAttribute(
      'href',
      '/deals/4',
    );
    expect(await within(section('Timeline')).findByText('Nothing logged yet.')).toBeInTheDocument();
  });

  it('says what is not set yet, and leaves out empty notes', async () => {
    setup({ 'GET /api/organizations/1': bare });
    await screen.findByRole('heading', { level: 1, name: 'Brightpath Logistics' });
    expect(fact('Industry')).toHaveTextContent('Not set');
    expect(fact('Website')).toHaveTextContent('Not set');
    expect(fact('Open value')).toHaveTextContent('$0');
    expect(screen.queryByRole('region', { name: 'Notes' })).not.toBeInTheDocument();
    expect(section('Contacts')).toHaveTextContent('No contacts yet.');
    expect(section('Deals')).toHaveTextContent('No deals yet.');
  });

  it("shows Not found for an organization that doesn't exist", async () => {
    setup({ 'GET /api/organizations/1': () => ({ status: 404, body: { message: 'Organization not found' } }) });
    expect(await screen.findByRole('heading', { name: 'Not found' })).toBeInTheDocument();
    expect(screen.getByText("That organization doesn't exist. It may have been deleted.")).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to organizations' })).toHaveAttribute('href', '/organizations');
  });

  it('shows Not found for an address that is not a record id, without asking the server', () => {
    const calls = setup({}, '/organizations/abc');
    expect(screen.getByRole('heading', { name: 'Not found' })).toBeInTheDocument();
    expect(calls).toEqual([]);
  });

  it("says why the organization couldn't load", async () => {
    setup({ 'GET /api/organizations/1': () => ({ status: 500, body: { message: 'The database is locked.' } }) });
    expect(await screen.findByRole('alert')).toHaveTextContent('The database is locked.');
    expect(screen.getByRole('button', { name: 'Dark mode' })).toBeInTheDocument();
  });

  it('has the mode toggle after Edit and Delete', async () => {
    setup({ 'GET /api/organizations/1': brightpath });
    const title = await screen.findByRole('heading', { level: 1, name: 'Brightpath Logistics' });
    const buttons = within(title.closest('header')!).getAllByRole('button');
    expect(buttons.slice(-3).map((button) => button.getAttribute('aria-label') ?? button.textContent)).toEqual([
      'Edit',
      'Delete',
      'Dark mode',
    ]);
  });

  it('edits the organization', async () => {
    const calls = setup({
      'GET /api/organizations/1': brightpath,
      'PATCH /api/organizations/1': (body: unknown) => ({ status: 200, body: { ...brightpath, ...(body as object) } }),
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Edit' }));

    const dialog = screen.getByRole('dialog', { name: 'Edit organization' });
    expect(within(dialog).getByLabelText(/^Name/)).toHaveValue('Brightpath Logistics');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(calls.find((c) => c.method === 'PATCH')?.path).toBe('/api/organizations/1');
  });

  it('adds a contact at this organization', async () => {
    setup({ 'GET /api/organizations/1': brightpath });
    await userEvent.click(await screen.findByRole('button', { name: 'Add contact' }));

    const dialog = screen.getByRole('dialog', { name: 'Add contact' });
    await waitFor(() => expect(within(dialog).getByLabelText('Organization')).toHaveValue('1'));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('adds a deal at this organization', async () => {
    setup({ 'GET /api/organizations/1': brightpath });
    await userEvent.click(await screen.findByRole('button', { name: 'Add deal' }));

    const dialog = screen.getByRole('dialog', { name: 'Add deal' });
    await waitFor(() => expect(within(dialog).getByLabelText(/^Organization/)).toHaveValue('1'));
  });

  it('goes back to the list once deleted', async () => {
    const calls = setup({
      'GET /api/organizations/1': brightpath,
      'GET /api/organizations/1/impact': { contacts: 1, deals: 1, activities: 0 },
      'DELETE /api/organizations/1': () => ({ status: 204 }),
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Delete' }));

    const dialog = screen.getByRole('alertdialog', { name: 'Delete organization' });
    await waitFor(() => expect(dialog).toHaveTextContent('This also deletes 1 contact and 1 deal.'));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete organization' }));

    expect(await screen.findByRole('heading', { name: 'All organizations' })).toBeInTheDocument();
    expect(calls.map((c) => `${c.method} ${c.path}`)).toContain('DELETE /api/organizations/1');
  });
});
