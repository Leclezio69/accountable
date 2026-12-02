import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithProviders } from '../../test/render';
import { ContactList } from './ContactList';
import type { Contact } from './queries';

const contact = (id: number, name: string, job_title: string | null): Contact => ({
  id,
  name,
  job_title,
  email: null,
  phone: null,
  organization_id: 1,
  organization_name: 'Brightpath Logistics',
  status: 'lead',
});

describe('ContactList', () => {
  it('says when there are no contacts', () => {
    renderWithProviders(<ContactList contacts={[]} />);
    expect(screen.getByText('No contacts yet.')).toBeInTheDocument();
  });

  it('links to each contact, with their status and job title', () => {
    renderWithProviders(
      <ContactList contacts={[contact(7, 'Dana Ortiz', 'Head of Ops'), contact(8, 'Kofi Mensah', null)]} />,
    );
    const [dana, kofi] = screen.getAllByRole('listitem');
    expect(within(dana).getByRole('link', { name: 'Dana Ortiz' })).toHaveAttribute('href', '/contacts/7');
    expect(dana).toHaveTextContent('Lead');
    expect(dana).toHaveTextContent('Head of Ops');
    expect(within(kofi).getByRole('link', { name: 'Kofi Mensah' })).toHaveAttribute('href', '/contacts/8');
    expect(kofi).toHaveTextContent(/^Kofi MensahLead$/);
  });
});
