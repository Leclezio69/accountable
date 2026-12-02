import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FunnelChart } from './FunnelChart';
import type { FunnelStep, MonthTotals } from './queries';
import { RevenueChart } from './RevenueChart';
import { WonChart } from './WonChart';

// jsdom does no layout, so the charts would measure themselves as zero wide and draw nothing. Give every element
// a size and a ResizeObserver to watch it with.
beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(800);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(320);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const months: MonthTotals[] = [
  { month: '2026-09-01', count: 2, value: 24_000 },
  { month: '2026-10-01', count: 0, value: 0 },
  { month: '2026-11-01', count: 3, value: 41_000 },
  { month: '2026-12-01', count: 1, value: 18_500 },
];

/**
 * Picks a month from the keyboard, as a keyboard user would: focusing the chart picks the first month and each
 * right arrow the next. Returns the chart's tooltip.
 */
function pickMonth(index: number) {
  const chart = screen.getByRole('application');
  chart.focus();
  for (let i = 0; i < index; i++) fireEvent.keyDown(chart, { key: 'ArrowRight' });
  return document.querySelector<HTMLElement>('.recharts-tooltip-wrapper')!;
}

describe('RevenueChart', () => {
  it('labels each month, puts the value axis on round amounts and labels the latest month', () => {
    const { container } = render(<RevenueChart months={months} />);
    const chart = within(container);

    for (const month of ['Sep', 'Oct', 'Nov', 'Dec']) expect(chart.getByText(month)).toBeInTheDocument();
    for (const tick of ['$0', '$20K', '$40K', '$60K']) expect(chart.getByText(tick)).toBeInTheDocument();
    expect(chart.getByText('$18.5K')).toBeInTheDocument();
    expect(chart.queryByText('$41K')).not.toBeInTheDocument();
  });

  it('shows the month and its revenue when a month is picked', () => {
    render(<RevenueChart months={months} />);

    const tooltip = pickMonth(2);

    expect(tooltip).toHaveTextContent('November 2026');
    expect(tooltip).toHaveTextContent('Revenue won');
    expect(tooltip).toHaveTextContent('$41,000');
  });
});

describe('WonChart', () => {
  it('labels each month', () => {
    const { container } = render(<WonChart months={months} />);

    for (const month of ['Sep', 'Oct', 'Nov', 'Dec']) expect(within(container).getByText(month)).toBeInTheDocument();
  });

  it('shows the month and how many deals were won when a month is picked', () => {
    render(<WonChart months={months} />);

    const tooltip = pickMonth(2);

    expect(tooltip).toHaveTextContent('November 2026');
    expect(tooltip).toHaveTextContent('Won');
    expect(tooltip).toHaveTextContent('3 deals');
  });
});

describe('FunnelChart', () => {
  const steps: FunnelStep[] = [
    { stage: 'new', count: 20, value: 400_000, share: 100 },
    { stage: 'qualified', count: 12, value: 260_000, share: 65 },
    { stage: 'proposal', count: 7, value: 150_000, share: 38 },
    { stage: 'negotiation', count: 4, value: 90_000, share: 23 },
    { stage: 'won', count: 1, value: 0, share: 0 },
  ];

  it("lists each step's name, value, deals and share of New's value, in order", () => {
    render(<FunnelChart steps={steps} />);

    expect(screen.getAllByRole('listitem').map((step) => step.textContent)).toEqual([
      'New$400,00020 deals, 100%',
      'Qualified$260,00012 deals, 65%',
      'Proposal$150,0007 deals, 38%',
      'Negotiation$90,0004 deals, 23%',
      'Won$01 deal, 0%',
    ]);
  });

  it('draws a step for every stage, even one with no value', () => {
    const { container } = render(<FunnelChart steps={steps} />);

    expect(container.querySelectorAll('.recharts-funnel-trapezoid')).toHaveLength(steps.length);
  });
});
