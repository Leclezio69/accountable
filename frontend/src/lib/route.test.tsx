import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithProviders } from '../test/render';
import { useRecordId } from './route';

function ShowRecordId() {
  const id = useRecordId();
  return <p>{id === null ? 'No record' : `Record ${id}`}</p>;
}

describe('useRecordId', () => {
  it('reads a whole-number id from the address', () => {
    renderWithProviders(<ShowRecordId />, { path: '/deals/4', route: '/deals/:id' });
    expect(screen.getByText('Record 4')).toBeInTheDocument();
  });

  it.each(['abc', '0', '-3', '2.5'])('gives no record for /deals/%s', (id) => {
    renderWithProviders(<ShowRecordId />, { path: `/deals/${id}`, route: '/deals/:id' });
    expect(screen.getByText('No record')).toBeInTheDocument();
  });
});
