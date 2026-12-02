import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockApi, renderWithProviders } from '../../test/render';
import { OrganizationsPage } from './OrganizationsPage';
import type { Organization } from './queries';

const brightpath: Organization = {
  id: 1,
  name: 'Brightpath Logistics',
  website: 'https://brightpath-logistics.example/',
  industry: 'Logistics',
  notes: null,
  contact_count: 1200,
  open_deal_count: 3,
  open_value: 74000,
};
const kestrel: Organization = {
  id: 2,
  name: 'Kestrel Media',
  website: null,
  industry: 'Media',
  notes: null,
  contact_count: 0,
  open_deal_count: 0,
  open_value: 0,
};
const organizations = [kestrel, brightpath];

function setup(routes: Record<string, unknown> = {}) {
  const calls = mockApi({ 'GET /api/organizations': organizations, ...routes });
  renderWithProviders(<OrganizationsPage />);
  return calls;
}

const row = (name: string) => screen.getByRole('link', { name }).closest('tr')!;
const cells = (name: string) =>
  within(row(name))
    .getAllByRole('cell')
    .map((cell) => cell.textContent);
// The first cell of each row, in the order shown.
const shownNames = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((tableRow) => within(tableRow).getAllByRole('cell')[0].textContent);

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('OrganizationsPage', () => {
  it('lists each organization with its industry, website, counts and open value, by name', async () => {
    setup();
    expect(screen.getByText('Loading organizations…')).toBeInTheDocument();

    expect(await screen.findByRole('link', { name: 'Brightpath Logistics' })).toHaveAttribute(
      'href',
      '/organizations/1',
    );
    expect(screen.getByRole('heading', { name: 'Organizations' }).parentElement).toHaveTextContent(
      /^Organizations\s*2$/,
    );
    expect(cells('Brightpath Logistics')).toEqual([
      'Brightpath Logistics',
      'Logistics',
      'brightpath-logistics.example',
      '1,200',
      '3',
      '$74,000',
      '',
    ]);
    expect(screen.getByRole('link', { name: 'brightpath-logistics.example' })).toHaveAttribute(
      'href',
      'https://brightpath-logistics.example/',
    );
    expect(cells('Kestrel Media')).toEqual(['Kestrel Media', 'Media', '', '0', '0', '$0', '']);

    expect(shownNames()).toEqual(['Brightpath Logistics', 'Kestrel Media']);
  });

  it('sorts by contacts, open deals and open value as numbers', async () => {
    setup({
      'GET /api/organizations': [brightpath, { ...kestrel, contact_count: 300, open_deal_count: 12, open_value: 9000 }],
    });
    await screen.findByRole('link', { name: 'Kestrel Media' });

    await userEvent.click(screen.getByRole('button', { name: 'Contacts' }));
    expect(screen.getByRole('columnheader', { name: 'Contacts' })).toHaveAttribute('aria-sort', 'ascending');
    expect(shownNames()).toEqual(['Kestrel Media', 'Brightpath Logistics']);

    await userEvent.click(screen.getByRole('button', { name: 'Open deals' }));
    expect(shownNames()).toEqual(['Brightpath Logistics', 'Kestrel Media']);

    await userEvent.click(screen.getByRole('button', { name: 'Open value' }));
    expect(shownNames()).toEqual(['Kestrel Media', 'Brightpath Logistics']);
  });

  it('searches by industry and website as well as name', async () => {
    setup();
    const search = await screen.findByRole('searchbox', { name: 'Search organizations' });

    await userEvent.type(search, 'media');
    expect(screen.getByRole('link', { name: 'Kestrel Media' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Brightpath Logistics' })).not.toBeInTheDocument();

    await userEvent.clear(search);
    await userEvent.type(search, 'brightpath-logistics.example');
    expect(screen.getByRole('link', { name: 'Brightpath Logistics' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Kestrel Media' })).not.toBeInTheDocument();
  });

  it("says why the list couldn't load", async () => {
    setup({ 'GET /api/organizations': () => ({ status: 503, body: { message: 'The server is starting up.' } }) });
    expect(await screen.findByRole('alert')).toHaveTextContent('The server is starting up.');
  });

  it('adds an organization from the header button', async () => {
    const calls = setup({
      'POST /api/organizations': (body: unknown) => ({ status: 201, body: { ...kestrel, id: 3, ...(body as object) } }),
    });
    await screen.findByRole('link', { name: 'Kestrel Media' });
    await userEvent.click(screen.getByRole('button', { name: 'Add organization' }));

    const dialog = screen.getByRole('dialog', { name: 'Add organization' });
    await userEvent.type(within(dialog).getByLabelText(/^Name/), 'Northwind Traders');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add organization' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(calls.find((c) => c.method === 'POST')?.body).toMatchObject({ name: 'Northwind Traders' });
  });

  it('offers to add the first organization when there are none', async () => {
    setup({ 'GET /api/organizations': [] });
    expect(await screen.findByText('No organizations yet.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Add the first organization' }));
    expect(screen.getByRole('dialog', { name: 'Add organization' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it("edits a row's organization", async () => {
    const calls = setup({
      'PATCH /api/organizations/2': (body: unknown) => ({ status: 200, body: { ...kestrel, ...(body as object) } }),
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Edit Kestrel Media' }));

    const dialog = screen.getByRole('dialog', { name: 'Edit organization' });
    const industry = within(dialog).getByLabelText('Industry');
    expect(industry).toHaveValue('Media');
    await userEvent.clear(industry);
    await userEvent.type(industry, 'Publishing');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(calls.find((c) => c.method === 'PATCH')?.body).toMatchObject({ industry: 'Publishing' });
  });

  it("deletes a row's organization once confirmed", async () => {
    const calls = setup({
      'GET /api/organizations/1/impact': { contacts: 2, deals: 3, activities: 0 },
      'DELETE /api/organizations/1': () => ({ status: 204 }),
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Delete Brightpath Logistics' }));

    const dialog = screen.getByRole('alertdialog', { name: 'Delete organization' });
    await waitFor(() => expect(dialog).toHaveTextContent('This also deletes 2 contacts and 3 deals.'));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete organization' }));

    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(calls.map((c) => `${c.method} ${c.path}`)).toContain('DELETE /api/organizations/1');
  });
});
