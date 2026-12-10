import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockApi, renderWithProviders } from '../../test/render';
import { ContactPage } from './ContactPage';
import type { ContactDetail } from './queries';

const dana: ContactDetail = {
  id: 7,
  name: 'Dana Ortiz',
  email: 'dana@brightpath.example',
  phone: '+44 (20) 7946-0000',
  job_title: 'Head of Operations',
  organization_id: 1,
  organization_name: 'Brightpath Logistics',
  status: 'qualified',
  deals: [
    {
      id: 4,
      name: 'Route planning license',
      organization_id: 1,
      organization_name: 'Brightpath Logistics',
      main_contact_id: 7,
      main_contact_name: 'Dana Ortiz',
      stage: 'proposal',
      value: 74000,
      probability: 50,
      expected_revenue: 37000,
      close_date: '2026-10-15',
      late: false,
      position: 0,
      furthest_stage: 'proposal',
    },
  ],
};

/** Opens the contact's page, with the Contacts page behind it so leaving it can be seen. */
function openPage(path: string, routes: Record<string, unknown>) {
  const calls = mockApi({ 'GET /api/contacts/7/timeline': [], 'GET /api/organizations': [], ...routes });
  renderWithProviders(
    <Routes>
      <Route path="/contacts/:id" element={<ContactPage />} />
      <Route path="/contacts" element={<h1>All contacts</h1>} />
    </Routes>,
    { path },
  );
  return calls;
}

const fact = (term: string) => screen.getByText(term, { selector: 'dt' }).nextElementSibling as HTMLElement;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ContactPage', () => {
  it('shows their details, their deals and their timeline', async () => {
    openPage('/contacts/7', { 'GET /api/contacts/7': dana });
    expect(screen.getByText('Loading…')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Dark mode' })).toBeInTheDocument();

    expect(await screen.findByRole('heading', { level: 1, name: 'Dana Ortiz' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Contacts' })).toHaveAttribute('href', '/contacts');
    expect(fact('Job title')).toHaveTextContent('Head of Operations');
    expect(within(fact('Organization')).getByRole('link', { name: 'Brightpath Logistics' })).toHaveAttribute(
      'href',
      '/organizations/1',
    );
    expect(within(fact('Email')).getByRole('link', { name: 'dana@brightpath.example' })).toHaveAttribute(
      'href',
      'mailto:dana@brightpath.example',
    );
    expect(within(fact('Phone')).getByRole('link', { name: '+44 (20) 7946-0000' })).toHaveAttribute(
      'href',
      'tel:+442079460000',
    );

    const deals = screen.getByRole('region', { name: 'Deals as main contact' });
    expect(within(deals).getByRole('link', { name: 'Route planning license' })).toHaveAttribute('href', '/deals/4');
    expect(
      await within(screen.getByRole('region', { name: 'Timeline' })).findByText('Nothing logged yet.'),
    ).toBeVisible();
  });

  it("says what isn't set", async () => {
    openPage('/contacts/7', {
      'GET /api/contacts/7': {
        ...dana,
        email: null,
        phone: null,
        job_title: null,
        organization_id: null,
        organization_name: null,
        deals: [],
      },
    });
    await screen.findByRole('heading', { level: 1, name: 'Dana Ortiz' });
    expect(fact('Job title')).toHaveTextContent('Not set');
    expect(fact('Organization')).toHaveTextContent('No organization');
    expect(fact('Email')).toHaveTextContent('Not set');
    expect(fact('Phone')).toHaveTextContent('Not set');
    expect(screen.getByText('Not the main contact on any deal.')).toBeInTheDocument();
  });

  it('opens the edit form with their details', async () => {
    openPage('/contacts/7', { 'GET /api/contacts/7': dana });
    await userEvent.click(await screen.findByRole('button', { name: 'Edit' }));

    const form = screen.getByRole('dialog', { name: 'Edit contact' });
    expect(within(form).getByLabelText(/^Name/)).toHaveValue('Dana Ortiz');
    await userEvent.click(within(form).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('goes back to the contacts once they are deleted', async () => {
    const calls = openPage('/contacts/7', {
      'GET /api/contacts/7': dana,
      'GET /api/contacts/7/impact': { activities: 0, deals: 1 },
      'DELETE /api/contacts/7': () => ({ status: 204 }),
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Delete' }));
    const confirm = screen.getByRole('button', { name: 'Delete contact' });
    await waitFor(() => expect(confirm).toBeEnabled());
    await userEvent.click(confirm);

    expect(await screen.findByRole('heading', { name: 'All contacts' })).toBeInTheDocument();
    expect(calls.some((c) => c.method === 'DELETE' && c.path === '/api/contacts/7')).toBe(true);
  });

  it("says the contact wasn't found when the address isn't a contact id", () => {
    const calls = openPage('/contacts/dana', {});
    expect(screen.getByRole('heading', { name: 'Not found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to contacts' })).toHaveAttribute('href', '/contacts');
    expect(calls).toEqual([]);
  });

  it("says the contact wasn't found when it doesn't exist", async () => {
    openPage('/contacts/7', {
      'GET /api/contacts/7': () => ({ status: 404, body: { message: 'Contact not found' } }),
    });
    expect(await screen.findByRole('heading', { name: 'Not found' })).toBeInTheDocument();
    expect(screen.getByText("That contact doesn't exist. It may have been deleted.")).toBeInTheDocument();
  });

  it("says why the contact couldn't be loaded", async () => {
    openPage('/contacts/7', {
      'GET /api/contacts/7': () => ({ status: 500, body: { message: 'The database is busy. Try again.' } }),
    });
    expect(await screen.findByRole('alert')).toHaveTextContent('The database is busy. Try again.');
    expect(screen.getByRole('button', { name: 'Dark mode' })).toBeInTheDocument();
  });

  it('has the mode toggle after Edit and Delete', async () => {
    openPage('/contacts/7', { 'GET /api/contacts/7': dana });
    const title = await screen.findByRole('heading', { level: 1, name: 'Dana Ortiz' });
    const buttons = within(title.closest('header')!).getAllByRole('button');
    expect(buttons.map((button) => button.getAttribute('aria-label') ?? button.textContent)).toEqual([
      'Edit',
      'Delete',
      'Dark mode',
    ]);
  });
});
