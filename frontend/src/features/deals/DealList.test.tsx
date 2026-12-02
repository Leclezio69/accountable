import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithProviders } from '../../test/render';
import { DealList } from './DealList';
import type { Deal } from './queries';

const deal = (fields: Partial<Deal> & Pick<Deal, 'id' | 'name'>): Deal => ({
  organization_id: 1,
  organization_name: 'Brightpath Logistics',
  main_contact_id: null,
  main_contact_name: null,
  stage: 'new',
  value: 10000,
  probability: 10,
  expected_revenue: 1000,
  close_date: '2026-12-20',
  late: false,
  position: 0,
  furthest_stage: 'new',
  ...fields,
});

describe('DealList', () => {
  it('says so when there are no deals', () => {
    renderWithProviders(<DealList deals={[]} empty="No deals for this organization yet." />);
    expect(screen.getByText('No deals for this organization yet.')).toBeInTheDocument();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  it('links each deal, with its value, stage and close date, and marks late ones', () => {
    renderWithProviders(
      <DealList
        deals={[
          deal({
            id: 7,
            name: 'Route planning license',
            stage: 'proposal',
            value: 74000,
            close_date: '2026-10-15',
            late: true,
          }),
          deal({ id: 9, name: 'Warehouse sensors' }),
        ]}
        empty="No deals yet."
      />,
    );
    const [late, onTime] = screen.getAllByRole('listitem').map((item) => within(item));
    expect(late.getByRole('link', { name: 'Route planning license' })).toHaveAttribute('href', '/deals/7');
    expect(late.getByText('$74,000')).toBeInTheDocument();
    expect(late.getByText('Proposal')).toBeInTheDocument();
    expect(late.getByText('Closes Oct 15, 2026')).toBeInTheDocument();
    expect(late.getByText('Late')).toBeInTheDocument();

    expect(onTime.getByRole('link', { name: 'Warehouse sensors' })).toHaveAttribute('href', '/deals/9');
    expect(onTime.getByText('Closes Dec 20, 2026')).toBeInTheDocument();
    expect(onTime.queryByText('Late')).not.toBeInTheDocument();
  });
});
