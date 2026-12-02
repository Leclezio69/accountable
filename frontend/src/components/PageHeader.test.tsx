import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PageHeader } from './PageHeader';

describe('PageHeader', () => {
  it('shows the title, its count and the actions beside it', () => {
    render(
      <PageHeader title="Deals" meta="12">
        <button type="button">Add deal</button>
      </PageHeader>,
    );
    const header = screen.getByRole('banner');
    expect(within(header).getByRole('heading', { level: 1, name: 'Deals' })).toBeInTheDocument();
    expect(header).toHaveTextContent('Deals12Add deal');
    expect(within(header).getByRole('button', { name: 'Add deal' })).toBeInTheDocument();
  });

  it('shows just the title while there is nothing else to show', () => {
    render(<PageHeader title="Deals" />);
    expect(screen.getByRole('banner')).toHaveTextContent(/^Deals$/);
  });
});
