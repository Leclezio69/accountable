import { describe, expect, it } from 'vitest';
import cases from '../../../shared/rule-cases.json';
import { expectedRevenueTotal, followUpGroup, followUpState, groupFollowUps, isLate, totalValue } from './rules';
import { STAGE_INFO, type Stage } from './stages';

describe('the shared rule cases', () => {
  it.each(cases.expected_revenue_total)('expected revenue total: $case', ({ deals, total }) => {
    expect(expectedRevenueTotal(deals)).toBe(total);
  });

  it.each(cases.late)('late: $case', ({ stage, close_date, today, late }) => {
    expect(isLate({ stage: stage as Stage, close_date }, today)).toBe(late);
  });

  it('has the same usual probabilities as the stages', () => {
    const usual = Object.fromEntries(Object.entries(STAGE_INFO).map(([stage, info]) => [stage, info.usualProbability]));
    expect(usual).toEqual(cases.usual_probability);
  });
});

describe('total value', () => {
  it('adds up the deals, and is zero with none', () => {
    expect(totalValue([{ value: 12500 }, { value: 30000 }])).toBe(42500);
    expect(totalValue([])).toBe(0);
  });
});

describe('follow-ups', () => {
  const today = '2026-11-29';

  it('are overdue, due today or upcoming, and done ones are never overdue', () => {
    expect(followUpState({ follow_up_date: '2026-11-28', done: false }, today)).toBe('overdue');
    expect(followUpState({ follow_up_date: '2026-11-29', done: false }, today)).toBe('today');
    expect(followUpState({ follow_up_date: '2026-11-30', done: false }, today)).toBe('upcoming');
    expect(followUpState({ follow_up_date: '2026-11-28', done: true }, today)).toBe('done');
  });

  it('fall into Overdue, Today, Next 7 days and Later at each boundary', () => {
    expect(followUpGroup('2026-11-28', today)).toBe('overdue');
    expect(followUpGroup('2026-11-29', today)).toBe('today');
    expect(followUpGroup('2026-11-30', today)).toBe('next7');
    expect(followUpGroup('2026-12-06', today)).toBe('next7');
    expect(followUpGroup('2026-12-07', today)).toBe('later');
  });

  it('group across a month and a year end', () => {
    expect(followUpGroup('2027-01-07', '2026-12-31')).toBe('next7');
    expect(followUpGroup('2027-01-08', '2026-12-31')).toBe('later');
    expect(followUpGroup('2028-03-07', '2028-02-29')).toBe('next7');
  });

  it('are listed in group order, leaving out empty groups', () => {
    const groups = groupFollowUps(
      [
        { id: 1, follow_up_date: '2026-12-20' },
        { id: 2, follow_up_date: '2026-11-01' },
        { id: 3, follow_up_date: '2026-11-29' },
      ],
      today,
    );
    expect(groups.map((g) => [g.label, g.items.map((i) => i.id)])).toEqual([
      ['Overdue', [2]],
      ['Today', [3]],
      ['Later', [1]],
    ]);
  });
});
