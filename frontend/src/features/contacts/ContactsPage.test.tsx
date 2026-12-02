import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockApi, renderWithProviders } from '../../test/render';
import { ContactsPage } from './ContactsPage';
import type { Contact } from './queries';

const contact = (id: number, name: string, status: Contact['status'], extra: Partial<Contact> = {}): Contact => ({
  id,
  name,
  status,
  email: null,
  phone: null,
  job_title: null,
  organization_id: null,
  organization_name: null,
  ...extra,
});

const contacts = [
  contact(7, 'Dana Ortiz', 'qualified', {
    email: 'dana@brightpath.example',
    phone: '+44 20 7946 0000',
    job_title: 'Head of Operations',
    organization_id: 1,
    organization_name: 'Brightpath Logistics',
  }),
  contact(8, 'Kofi Mensah', 'lead'),
  contact(9, 'Theo Nakamura', 'lead'),
];

/** The page address, as the address bar would show it. */
function Address() {
  const { pathname, search } = useLocation();
  return <output aria-label="Address">{pathname + search}</output>;
}

function openPage(path = '/contacts', routes: Record<string, unknown> = { 'GET /api/contacts': contacts }) {
  const calls = mockApi({ 'GET /api/organizations': [], ...routes });
  renderWithProviders(
    <>
      <ContactsPage />
      <Address />
    </>,
    { path },
  );
  return calls;
}

const rowNames = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0].textContent);

const filterButton = (name: RegExp) =>
  within(screen.getByRole('group', { name: 'Filter by status' })).getByRole('button', { name });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ContactsPage', () => {
  it('lists every contact with their details', async () => {
    openPage();
    expect(screen.getByText('Loading contacts…')).toBeInTheDocument();

    const dana = (await screen.findByRole('link', { name: 'Dana Ortiz' })).closest('tr')!;
    expect(screen.getByRole('heading', { name: 'Contacts' }).parentElement).toHaveTextContent('Contacts3');
    expect(rowNames()).toEqual(['Dana Ortiz', 'Kofi Mensah', 'Theo Nakamura']);
    expect(within(dana).getByRole('link', { name: 'Dana Ortiz' })).toHaveAttribute('href', '/contacts/7');
    expect(within(dana).getByRole('link', { name: 'Brightpath Logistics' })).toHaveAttribute(
      'href',
      '/organizations/1',
    );
    expect(within(dana).getByRole('link', { name: 'dana@brightpath.example' })).toHaveAttribute(
      'href',
      'mailto:dana@brightpath.example',
    );
    expect(dana).toHaveTextContent('Qualified');
    expect(dana).toHaveTextContent('Head of Operations');
    expect(dana).toHaveTextContent('+44 20 7946 0000');
  });

  it('filters by status, with a count on each choice, and keeps the filter in the address', async () => {
    openPage();
    await screen.findByRole('link', { name: 'Dana Ortiz' });
    expect(filterButton(/^All/)).toHaveAttribute('aria-pressed', 'true');
    expect(filterButton(/^All/)).toHaveTextContent('All3');
    expect(filterButton(/^Leads/)).toHaveTextContent('Leads2');
    expect(filterButton(/^Qualified/)).toHaveTextContent('Qualified1');
    expect(filterButton(/^Customers/)).toHaveTextContent('Customers0');

    await userEvent.click(filterButton(/^Leads/));
    expect(filterButton(/^Leads/)).toHaveAttribute('aria-pressed', 'true');
    expect(rowNames()).toEqual(['Kofi Mensah', 'Theo Nakamura']);
    expect(screen.getByRole('status', { name: 'Address' })).toHaveTextContent('/contacts?status=lead');

    await userEvent.click(filterButton(/^All/));
    expect(rowNames()).toEqual(['Dana Ortiz', 'Kofi Mensah', 'Theo Nakamura']);
    expect(screen.getByRole('status', { name: 'Address' })).toHaveTextContent(/^\/contacts$/);
  });

  it('searches job title, organization, email and phone as well as the name', async () => {
    openPage('/contacts', {
      'GET /api/contacts': [
        ...contacts,
        contact(10, 'Amara Osei', 'customer', { email: 'amara@kestrel.example' }),
        contact(11, 'Lena Fischer', 'lead', { phone: '+49 30 1234 5678' }),
        contact(12, 'Ravi Patel', 'lead', { organization_id: 2, organization_name: 'Kestrel Media' }),
      ],
    });
    const search = await screen.findByRole('searchbox', { name: 'Search contacts' });

    await userEvent.type(search, 'operations');
    expect(rowNames()).toEqual(['Dana Ortiz']);

    await userEvent.clear(search);
    await userEvent.type(search, 'kestrel');
    expect(rowNames()).toEqual(['Amara Osei', 'Ravi Patel']);

    await userEvent.clear(search);
    await userEvent.type(search, '1234');
    expect(rowNames()).toEqual(['Lena Fischer']);
  });

  it('sorts by status in the order a contact moves through them', async () => {
    openPage('/contacts', {
      'GET /api/contacts': [...contacts, contact(10, 'Amara Osei', 'customer')],
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Status' }));
    expect(rowNames()).toEqual(['Kofi Mensah', 'Theo Nakamura', 'Dana Ortiz', 'Amara Osei']);

    await userEvent.click(screen.getByRole('button', { name: 'Status' }));
    expect(rowNames()).toEqual(['Amara Osei', 'Dana Ortiz', 'Kofi Mensah', 'Theo Nakamura']);
  });

  it('opens with the status in the address, and says when no contact has it', async () => {
    openPage('/contacts?status=customer');
    expect(await screen.findByText('No customers yet.')).toBeInTheDocument();
    expect(filterButton(/^Customers/)).toHaveAttribute('aria-pressed', 'true');
  });

  it("ignores a status in the address that isn't one", async () => {
    openPage('/contacts?status=friend');
    await screen.findByRole('link', { name: 'Dana Ortiz' });
    expect(filterButton(/^All/)).toHaveAttribute('aria-pressed', 'true');
    expect(rowNames()).toHaveLength(3);
  });

  it('offers to add the first contact when there are none', async () => {
    openPage('/contacts', { 'GET /api/contacts': [] });
    await userEvent.click(await screen.findByRole('button', { name: 'Add the first contact' }));
    expect(screen.getByRole('dialog', { name: 'Add contact' })).toBeInTheDocument();
  });

  it('opens the add form from the page header', async () => {
    openPage();
    await screen.findByRole('link', { name: 'Dana Ortiz' });
    await userEvent.click(screen.getByRole('button', { name: 'Add contact' }));

    const form = screen.getByRole('dialog', { name: 'Add contact' });
    expect(within(form).getByLabelText(/^Name/)).toHaveValue('');
    await userEvent.click(within(form).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('opens the edit form for a row', async () => {
    openPage('/contacts', { 'GET /api/contacts': contacts, 'GET /api/contacts/8': { ...contacts[1], deals: [] } });
    await userEvent.click(await screen.findByRole('button', { name: 'Edit Kofi Mensah' }));

    const form = screen.getByRole('dialog', { name: 'Edit contact' });
    expect(within(form).getByLabelText(/^Name/)).toHaveValue('Kofi Mensah');
    await userEvent.click(within(form).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('asks before deleting a row', async () => {
    openPage('/contacts', {
      'GET /api/contacts': contacts,
      'GET /api/contacts/9/impact': { activities: 0, deals: 0 },
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Delete Theo Nakamura' }));

    const confirm = screen.getByRole('alertdialog', { name: 'Delete contact' });
    await waitFor(() => expect(confirm).toHaveTextContent('Theo Nakamura will be deleted. Nothing else is deleted.'));
    await userEvent.click(within(confirm).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it("says why the contacts couldn't be loaded", async () => {
    openPage('/contacts', {
      'GET /api/contacts': () => ({ status: 500, body: { message: 'The database is busy. Try again.' } }),
    });
    expect(await screen.findByRole('alert')).toHaveTextContent('The database is busy. Try again.');
  });
});
