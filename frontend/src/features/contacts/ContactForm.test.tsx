import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Toaster } from 'sonner';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockApi, renderWithProviders } from '../../test/render';
import { ContactForm } from './ContactForm';
import type { Contact } from './queries';

const organizations = [
  {
    id: 1,
    name: 'Brightpath Logistics',
    website: null,
    industry: null,
    notes: null,
    contact_count: 1,
    open_deal_count: 2,
    open_value: 0,
  },
  {
    id: 2,
    name: 'Kestrel Media',
    website: null,
    industry: null,
    notes: null,
    contact_count: 0,
    open_deal_count: 0,
    open_value: 0,
  },
];
const dana: Contact = {
  id: 7,
  name: 'Dana Ortiz',
  email: null,
  phone: null,
  job_title: null,
  organization_id: 1,
  organization_name: 'Brightpath Logistics',
  status: 'qualified',
};
const deal = (id: number) => ({ id, name: `Deal ${id}`, organization_id: 1, main_contact_id: 7, stage: 'proposal' });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ContactForm', () => {
  it('warns how many deals will lose this contact as main contact when the organization changes', async () => {
    mockApi({ 'GET /api/organizations': organizations, 'GET /api/contacts/7': { ...dana, deals: [deal(1), deal(2)] } });
    renderWithProviders(<ContactForm contact={dana} onClose={() => {}} />);
    const organization = screen.getByLabelText('Organization');
    await waitFor(() => expect(screen.getByRole('option', { name: 'Kestrel Media' })).toBeInTheDocument());
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    await userEvent.selectOptions(organization, '2');
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Dana Ortiz will stop being the main contact on 2 deals',
    );
    expect(organization).toHaveAccessibleDescription(/2 deals/);

    await userEvent.selectOptions(organization, '');
    expect(screen.getByRole('status')).toHaveTextContent('2 deals');

    await userEvent.selectOptions(organization, '1');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('adds a contact, starting at the organization it was added from', async () => {
    const calls = mockApi({
      'GET /api/organizations': organizations,
      'POST /api/contacts': (body: unknown) => ({ status: 201, body: { ...dana, id: 8, ...(body as object) } }),
    });
    const onSaved = vi.fn();
    const onClose = vi.fn();
    renderWithProviders(
      <>
        <ContactForm defaultOrganizationId={2} onClose={onClose} onSaved={onSaved} />
        <Toaster />
      </>,
    );
    expect(screen.getByRole('dialog', { name: 'Add contact' })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText('Organization')).toHaveValue('2'));
    expect(screen.getByLabelText(/^Status/)).toHaveValue('lead');

    await userEvent.type(screen.getByLabelText(/^Name/), 'Kofi Mensah');
    await userEvent.type(screen.getByLabelText('Job title'), 'Head of Ops');
    await userEvent.type(screen.getByLabelText('Email'), 'kofi@kestrel.example');
    await userEvent.type(screen.getByLabelText('Phone'), '+44 20 7946 0000');
    await userEvent.selectOptions(screen.getByLabelText(/^Status/), 'qualified');
    await userEvent.click(screen.getByRole('button', { name: 'Add contact' }));

    expect(await screen.findByText('Added Kofi Mensah')).toBeInTheDocument();
    expect(calls.find((c) => c.method === 'POST')?.body).toEqual({
      name: 'Kofi Mensah',
      job_title: 'Head of Ops',
      email: 'kofi@kestrel.example',
      phone: '+44 20 7946 0000',
      organization_id: 2,
      status: 'qualified',
    });
    expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ id: 8, name: 'Kofi Mensah' }));
    expect(onClose).toHaveBeenCalled();
  });

  it('edits a contact, starting from what they have now', async () => {
    const calls = mockApi({
      'GET /api/organizations': organizations,
      'GET /api/contacts/7': { ...dana, deals: [] },
      'PATCH /api/contacts/7': (body: unknown) => ({ status: 200, body: { ...dana, ...(body as object) } }),
    });
    renderWithProviders(
      <>
        <ContactForm contact={{ ...dana, email: 'dana@brightpath.example' }} onClose={() => {}} />
        <Toaster />
      </>,
    );
    expect(screen.getByLabelText(/^Name/)).toHaveValue('Dana Ortiz');
    expect(screen.getByLabelText('Email')).toHaveValue('dana@brightpath.example');
    expect(screen.getByLabelText('Phone')).toHaveValue('');
    expect(screen.getByLabelText(/^Status/)).toHaveValue('qualified');

    await userEvent.clear(screen.getByLabelText(/^Name/));
    await userEvent.type(screen.getByLabelText(/^Name/), 'Dana Ortiz-Reyes');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByText('Saved Dana Ortiz-Reyes')).toBeInTheDocument();
    expect(calls.find((c) => c.method === 'PATCH')?.body).toEqual({
      name: 'Dana Ortiz-Reyes',
      job_title: '',
      email: 'dana@brightpath.example',
      phone: '',
      organization_id: 1,
      status: 'qualified',
    });
  });

  it('shows 422 errors next to their fields, and the message when a field it has no place for is wrong', async () => {
    mockApi({
      'GET /api/organizations': organizations,
      'POST /api/contacts': () => ({
        status: 422,
        body: {
          message: 'Check the highlighted fields.',
          fields: { email: 'Enter an email address like name@example.com', nickname: 'Not allowed' },
        },
      }),
    });
    const onClose = vi.fn();
    renderWithProviders(<ContactForm onClose={onClose} />);
    await userEvent.type(screen.getByLabelText('Email'), 'dana');
    await userEvent.click(screen.getByRole('button', { name: 'Add contact' }));

    const email = screen.getByLabelText('Email');
    await waitFor(() => expect(email).toHaveAccessibleDescription('Enter an email address like name@example.com'));
    expect(email).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent('Check the highlighted fields.');
    expect(onClose).not.toHaveBeenCalled();
  });

  it("doesn't warn about deals when they aren't the main contact on any", async () => {
    mockApi({ 'GET /api/organizations': organizations, 'GET /api/contacts/7': { ...dana, deals: [] } });
    renderWithProviders(<ContactForm contact={dana} onClose={() => {}} />);
    await waitFor(() => expect(screen.getByRole('option', { name: 'Kestrel Media' })).toBeInTheDocument());

    await userEvent.selectOptions(screen.getByLabelText('Organization'), '2');
    expect(screen.getByLabelText('Organization')).toHaveValue('2');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it("doesn't warn about deals it couldn't load", async () => {
    mockApi({
      'GET /api/organizations': organizations,
      'GET /api/contacts/7': () => ({ status: 500, body: { message: 'The database is busy. Try again.' } }),
    });
    renderWithProviders(<ContactForm contact={dana} onClose={() => {}} />);
    await waitFor(() => expect(screen.getByRole('option', { name: 'Kestrel Media' })).toBeInTheDocument());

    await userEvent.selectOptions(screen.getByLabelText('Organization'), '2');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('closes on Cancel without saving', async () => {
    const calls = mockApi({ 'GET /api/organizations': organizations });
    const onClose = vi.fn();
    renderWithProviders(<ContactForm onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(onClose).toHaveBeenCalled();
    expect(calls.filter((c) => c.method !== 'GET')).toEqual([]);
  });
});
