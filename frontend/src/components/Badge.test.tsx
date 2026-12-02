import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { STAGES, STATUSES } from '../lib/stages';
import { LateBadge, StageBadge, StatusBadge } from './Badge';

describe('badges', () => {
  it.each(STAGES)('the %s stage badge shows its name', (stage) => {
    const names = {
      new: 'New',
      qualified: 'Qualified',
      proposal: 'Proposal',
      negotiation: 'Negotiation',
      won: 'Won',
      lost: 'Lost',
    };
    render(<StageBadge stage={stage} />);
    expect(screen.getByText(names[stage])).toBeInTheDocument();
  });

  it.each(STATUSES)('the %s status badge shows its name', (status) => {
    const names = { lead: 'Lead', qualified: 'Qualified', customer: 'Customer' };
    render(<StatusBadge status={status} />);
    expect(screen.getByText(names[status])).toBeInTheDocument();
  });

  it('shows the word Late and a clock, so colour is never the only signal', () => {
    const { container } = render(<LateBadge />);
    expect(screen.getByText('Late')).toBeInTheDocument();
    expect(container.querySelector('svg.lucide-clock')).not.toBeNull();
  });
});
