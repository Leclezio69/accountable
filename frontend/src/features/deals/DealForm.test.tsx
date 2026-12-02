import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { addDays, todayString } from '../../lib/dates';
import { mockApi, renderWithProviders } from '../../test/render';
import { DealForm } from './DealForm';
import type { Deal } from './queries';

const organizations = [
  {
    id: 1,
    name: 'Brightpath Logistics',
    website: null,
    industry: 'Logistics',
    notes: null,
    contact_count: 2,
    open_deal_count: 0,
    open_value: 0,
  },
  {
    id: 2,
    name: 'Kestrel Media',
    website: null,
    industry: 'Media',
    notes: null,
    contact_count: 1,
    open_deal_count: 0,
    open_value: 0,
  },
];
const contact = (id: number, name: string, organization_id: number) => ({
  id,
  name,
  organization_id,
  organization_name: '',
  email: null,
  phone: null,
  job_title: null,
  status: 'lead',
});
const contacts = [contact(1, 'Dana Ortiz', 1), contact(2, 'Kofi Mensah', 1), contact(3, 'Theo Nakamura', 2)];

function setup(routes: Record<string, unknown> = {}, deal?: Deal) {
  const calls = mockApi({ 'GET /api/organizations': organizations, 'GET /api/contacts': contacts, ...routes });
  renderWithProviders(<DealForm deal={deal} onClose={() => {}} />);
  return calls;
}

// At Proposal, with a probability set by hand.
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
  furthest_stage: 'proposal',
};
const saved = (body: unknown) => ({ status: 200, body: { ...deal, ...(body as object) } });

const optionNames = (select: HTMLElement) =>
  within(select)
    .getAllByRole('option')
    .map((o) => o.textContent);

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('DealForm', () => {
  it('fills in the probability when a stage is picked, and it can then be changed', async () => {
    setup();
    const probability = screen.getByLabelText('Probability of close (%)');
    expect(probability).toHaveValue(10);

    await userEvent.selectOptions(screen.getByLabelText(/^Stage/), 'negotiation');
    expect(probability).toHaveValue(75);

    await userEvent.clear(probability);
    await userEvent.type(probability, '60');
    expect(probability).toHaveValue(60);

    await userEvent.selectOptions(screen.getByLabelText(/^Stage/), 'lost');
    expect(probability).toHaveValue(0);
  });

  it('defaults the close date to 30 days ahead', () => {
    setup();
    expect(screen.getByLabelText(/^Close date/)).toHaveValue(addDays(todayString(), 30));
  });

  it("offers only the chosen organization's contacts, and changing the organization clears the main contact", async () => {
    setup();
    const organization = screen.getByLabelText(/^Organization/);
    const mainContact = screen.getByLabelText('Main contact');
    await waitFor(() => expect(optionNames(organization)).toContain('Kestrel Media'));
    expect(mainContact).toBeDisabled();

    await userEvent.selectOptions(organization, '1');
    expect(optionNames(mainContact)).toEqual(['No main contact', 'Dana Ortiz', 'Kofi Mensah']);
    await userEvent.selectOptions(mainContact, '2');
    expect(mainContact).toHaveValue('2');

    await userEvent.selectOptions(organization, '2');
    expect(mainContact).toHaveValue('');
    expect(optionNames(mainContact)).toEqual(['No main contact', 'Theo Nakamura']);
  });

  it('adds a deal with what was typed, then closes', async () => {
    const calls = mockApi({
      'GET /api/organizations': organizations,
      'GET /api/contacts': contacts,
      'POST /api/deals': (body: unknown) => ({ status: 201, body: { ...deal, ...(body as object), id: 8 } }),
    });
    const onClose = vi.fn();
    renderWithProviders(<DealForm onClose={onClose} />);
    await userEvent.type(screen.getByLabelText(/^Name/), 'Fleet tracking');
    const organization = screen.getByLabelText(/^Organization/);
    await waitFor(() => expect(optionNames(organization)).toContain('Brightpath Logistics'));
    await userEvent.selectOptions(organization, '1');
    await userEvent.type(screen.getByLabelText(/^Value/), '12000');
    await userEvent.click(screen.getByRole('button', { name: 'Add deal' }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(calls.find((c) => c.method === 'POST')?.body).toMatchObject({
      name: 'Fleet tracking',
      organization_id: 1,
      main_contact_id: null,
      value: 12000,
      stage: 'new',
    });
  });

  it('shows 422 errors next to their fields', async () => {
    const calls = setup({
      'POST /api/deals': () => ({
        status: 422,
        body: {
          message: 'Check the highlighted fields.',
          fields: { name: "This can't be empty", value: 'Enter 0 or more' },
        },
      }),
    });
    await userEvent.type(screen.getByLabelText(/^Value/), '-5');
    await userEvent.click(screen.getByRole('button', { name: 'Add deal' }));

    const name = screen.getByLabelText(/^Name/);
    await waitFor(() => expect(name).toHaveAccessibleDescription("This can't be empty"));
    expect(name).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText(/^Value/)).toHaveAccessibleDescription('Enter 0 or more');
    expect(calls.find((c) => c.method === 'POST')?.body).toMatchObject({ value: -5, probability: 10, stage: 'new' });
  });

  it('an edit that changes the stage sends only the stage, so the server applies the rules', async () => {
    const calls = setup({ 'PATCH /api/deals/7': saved }, deal);
    await userEvent.selectOptions(screen.getByLabelText(/^Stage/), 'won');
    expect(screen.getByLabelText(/^Close date/)).toHaveAccessibleDescription(/sets the close date to today/);
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() =>
      expect(calls.find((c) => c.method === 'PATCH')?.body).toEqual({ stage: 'won', probability: 100 }),
    );
  });

  it('a probability and close date typed back to their old values are still sent with a change of stage', async () => {
    const calls = setup({ 'PATCH /api/deals/7': saved }, deal);
    await userEvent.selectOptions(screen.getByLabelText(/^Stage/), 'lost');
    const probability = screen.getByLabelText('Probability of close (%)');
    expect(probability).toHaveValue(0);
    await userEvent.clear(probability);
    await userEvent.type(probability, '60');
    const closeDate = screen.getByLabelText(/^Close date/);
    fireEvent.change(closeDate, { target: { value: '2026-10-20' } });
    fireEvent.change(closeDate, { target: { value: '2026-10-15' } });
    expect(closeDate).not.toHaveAccessibleDescription(/sets the close date to today/);
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() =>
      expect(calls.find((c) => c.method === 'PATCH')?.body).toEqual({
        stage: 'lost',
        probability: 60,
        close_date: '2026-10-15',
      }),
    );
  });
});
