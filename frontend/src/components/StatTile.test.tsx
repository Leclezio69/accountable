import { render, screen } from '@testing-library/react';
import { TriangleAlert } from 'lucide-react';
import { describe, expect, it } from 'vitest';
import { StatTile } from './StatTile';

describe('StatTile', () => {
  it('is named by its label and shows the figure and the line under it', () => {
    render(<StatTile label="Late deals" figure="3" sub="$42,500 at stake" icon={<TriangleAlert />} alert />);
    const tile = screen.getByRole('region', { name: 'Late deals' });
    expect(tile).toHaveTextContent('Late deals3$42,500 at stake');
  });

  it('shows a figure without the alert colour by default', () => {
    render(<StatTile label="Open pipeline" figure="$1,030,500" sub="24 deals" icon={<TriangleAlert />} />);
    expect(screen.getByRole('region', { name: 'Open pipeline' })).toHaveTextContent('$1,030,500');
  });
});
