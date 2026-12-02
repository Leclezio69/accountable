import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Toaster } from 'sonner';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockApi, renderWithProviders } from '../../test/render';
import { OrganizationForm } from './OrganizationForm';
import type { Organization } from './queries';

const organization = (id: number, name: string, industry: string | null): Organization => ({
  id,
  name,
  website: null,
  industry,
  notes: null,
  contact_count: 0,
  open_deal_count: 0,
  open_value: 0,
});
const brightpath: Organization = {
  ...organization(1, 'Brightpath Logistics', 'Logistics'),
  website: 'https://brightpath-logistics.example',
  notes: 'Prefers email.',
};
const organizations = [
  brightpath,
  organization(2, 'Kestrel Media', 'Media'),
  organization(3, 'Harbor Freight Co', 'Logistics'),
  organization(4, 'Quiet Labs', null),
];
const saved = (body: unknown) => ({ status: 200, body: { ...brightpath, ...(body as object) } });

function setup(routes: Record<string, unknown> = {}, props: Partial<Parameters<typeof OrganizationForm>[0]> = {}) {
  const calls = mockApi({ 'GET /api/organizations': organizations, ...routes });
  const onClose = vi.fn();
  const onSaved = vi.fn();
  renderWithProviders(
    <>
      <OrganizationForm onClose={onClose} onSaved={onSaved} {...props} />
      <Toaster />
    </>,
  );
  return { calls, onClose, onSaved };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('OrganizationForm', () => {
  it('adds an organization with what was typed', async () => {
    const { calls, onClose, onSaved } = setup({
      'POST /api/organizations': (body: unknown) => ({
        status: 201,
        body: { ...organization(9, '', null), ...(body as object) },
      }),
    });
    expect(screen.getByRole('dialog', { name: 'Add organization' })).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText(/^Name/), 'Northwind Traders');
    await userEvent.type(screen.getByLabelText('Website'), 'northwind.example');
    await userEvent.type(screen.getByLabelText('Industry'), 'Retail');
    await userEvent.type(screen.getByLabelText('Notes'), 'Met at the expo.');
    await userEvent.click(screen.getByRole('button', { name: 'Add organization' }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(calls.find((c) => c.method === 'POST')?.body).toEqual({
      name: 'Northwind Traders',
      website: 'northwind.example',
      industry: 'Retail',
      notes: 'Met at the expo.',
    });
    expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ id: 9, name: 'Northwind Traders' }));
    expect(await screen.findByText('Added Northwind Traders')).toBeInTheDocument();
  });

  it('suggests each industry already in use once, in order', async () => {
    setup();
    // The browser shows a datalist's options as suggestions under the field, so they aren't in the page itself.
    const suggestions = () =>
      screen.queryAllByRole('option', { hidden: true }).map((option) => option.getAttribute('value'));
    await waitFor(() => expect(suggestions()).toEqual(['Logistics', 'Media']));
    expect(screen.getByLabelText('Industry')).toHaveAttribute('list', 'industry-suggestions');
  });

  it('opens an edit with the saved values, and saves the changes', async () => {
    const { calls, onClose } = setup({ 'PATCH /api/organizations/1': saved }, { organization: brightpath });
    expect(screen.getByRole('dialog', { name: 'Edit organization' })).toBeInTheDocument();
    const name = screen.getByLabelText(/^Name/);
    expect(name).toHaveValue('Brightpath Logistics');
    expect(screen.getByLabelText('Website')).toHaveValue('https://brightpath-logistics.example');
    expect(screen.getByLabelText('Industry')).toHaveValue('Logistics');
    expect(screen.getByLabelText('Notes')).toHaveValue('Prefers email.');

    await userEvent.clear(name);
    await userEvent.type(name, 'Brightpath Freight');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(calls.find((c) => c.method === 'PATCH')?.body).toMatchObject({ name: 'Brightpath Freight' });
    expect(await screen.findByText('Saved Brightpath Freight')).toBeInTheDocument();
  });

  it('opens an edit of an organization with nothing but a name as empty fields', () => {
    setup({}, { organization: organization(4, 'Quiet Labs', null) });
    expect(screen.getByLabelText('Website')).toHaveValue('');
    expect(screen.getByLabelText('Industry')).toHaveValue('');
    expect(screen.getByLabelText('Notes')).toHaveValue('');
  });

  it('shows 422 errors next to their fields, and stays open', async () => {
    const { onClose } = setup({
      'POST /api/organizations': () => ({
        status: 422,
        body: { message: 'Check the highlighted fields.', fields: { name: "This can't be empty" } },
      }),
    });
    await userEvent.click(screen.getByRole('button', { name: 'Add organization' }));

    const name = screen.getByLabelText(/^Name/);
    await waitFor(() => expect(name).toHaveAccessibleDescription("This can't be empty"));
    expect(name).toHaveAttribute('aria-invalid', 'true');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("says why a save failed when it isn't about one of its fields", async () => {
    setup({
      'POST /api/organizations': () => ({ status: 409, body: { message: 'That organization already exists.' } }),
    });
    await userEvent.type(screen.getByLabelText(/^Name/), 'Kestrel Media');
    await userEvent.click(screen.getByRole('button', { name: 'Add organization' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('That organization already exists.');
    expect(screen.getByRole('dialog', { name: 'Add organization' })).toBeInTheDocument();
  });

  it('closes on Cancel without saving', async () => {
    const { calls, onClose } = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalled();
    expect(calls.filter((c) => c.method !== 'GET')).toEqual([]);
  });
});
