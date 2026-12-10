import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PageHeader } from './PageHeader';

describe('PageHeader', () => {
  it('shows the title, its count and the actions beside it, with the mode toggle last', () => {
    render(
      <PageHeader title="Deals" meta="12">
        <button type="button">Add deal</button>
      </PageHeader>,
    );
    const header = screen.getByRole('banner');
    expect(within(header).getByRole('heading', { level: 1, name: 'Deals' })).toBeInTheDocument();
    expect(header).toHaveTextContent('Deals12Add deal');
    const [add, toggle, ...rest] = within(header).getAllByRole('button');
    expect(add).toHaveAccessibleName('Add deal');
    expect(toggle).toHaveAccessibleName('Dark mode');
    expect(rest).toEqual([]);
  });

  it('shows just the title and the mode toggle while there is nothing else to show', () => {
    render(<PageHeader title="Deals" />);
    const header = screen.getByRole('banner');
    expect(header).toHaveTextContent(/^Deals$/);
    expect(within(header).getByRole('button')).toHaveAccessibleName('Dark mode');
  });
});
