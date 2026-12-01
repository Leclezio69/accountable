import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockApi, renderWithProviders } from '../../test/render';
import { ContactForm } from './ContactForm';
import type { Contact } from './queries';

const organizations = [
  { id: 1, name: 'Brightpath Logistics', website: null, industry: null, notes: null, contact_count: 1, open_deal_count: 2, open_value: 0 },
  { id: 2, name: 'Kestrel Media', website: null, industry: null, notes: null, contact_count: 0, open_deal_count: 0, open_value: 0 },
];
const dana: Contact = {
  id: 7, name: 'Dana Ortiz', email: null, phone: null, job_title: null, organization_id: 1, organization_name: 'Brightpath Logistics', status: 'qualified',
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
    expect(await screen.findByRole('status')).toHaveTextContent('Dana Ortiz will stop being the main contact on 2 deals');
    expect(organization).toHaveAccessibleDescription(/2 deals/);

    await userEvent.selectOptions(organization, '');
    expect(screen.getByRole('status')).toHaveTextContent('2 deals');

    await userEvent.selectOptions(organization, '1');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});
