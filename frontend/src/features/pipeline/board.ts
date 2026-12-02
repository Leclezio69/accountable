// The board's own logic, kept apart from the screen so it can be tested: which deals it shows, its totals,
// a move applied to its own copy of the deals before the server answers, and the before_id a drop sends.

import { addDays } from '../../lib/dates';
import { expectedRevenueTotal, isLate, totalValue } from '../../lib/rules';
import { isOpenStage, STAGES, usualProbability, type Stage } from '../../lib/stages';
import type { Deal } from '../deals/queries';

/** Won and Lost show the deals closed in the last 90 days (PIPE-1, Concern 1). */
export const CLOSED_WINDOW_DAYS = 90;

export function isOnBoard(deal: Deal, today: string): boolean {
  return isOpenStage(deal.stage) || deal.close_date >= addDays(today, -CLOSED_WINDOW_DAYS);
}

const byPosition = (a: Deal, b: Deal) => a.position - b.position || a.id - b.id;

/** Each column's deals, top first. */
export function columnsOf(deals: Deal[], today: string): Record<Stage, Deal[]> {
  const columns = Object.fromEntries(STAGES.map((stage) => [stage, [] as Deal[]])) as Record<Stage, Deal[]>;
  for (const deal of deals) {
    if (isOnBoard(deal, today)) columns[deal.stage].push(deal);
  }
  for (const stage of STAGES) columns[stage].sort(byPosition);
  return columns;
}

export interface Totals {
  count: number;
  value: number;
  expected: number;
}

/** Count, total value and expected revenue, with the expected revenue rounded once (DEAL-4). */
export function totalsOf(deals: Deal[]): Totals {
  return { count: deals.length, value: totalValue(deals), expected: expectedRevenueTotal(deals) };
}

/** The board's header: every open deal (PIPE-4). */
export function openTotals(deals: Deal[]): Totals {
  return totalsOf(deals.filter((deal) => isOpenStage(deal.stage)));
}

/**
 * The deals as they'll be once a move is saved, so the totals change the moment a card is dropped (PIPE-4).
 * A new stage takes its usual probability, and Won and Lost take today's date, as the server will do (Risk 4).
 * The column is numbered again from 0, with the deal above `beforeId`, or at the bottom when it's null.
 */
export function moveLocally(
  deals: Deal[],
  dealId: number,
  stage: Stage,
  beforeId: number | null,
  today: string,
): Deal[] {
  const moving = deals.find((deal) => deal.id === dealId);
  if (!moving) return deals;

  let moved = moving;
  if (stage !== moving.stage) {
    const probability = usualProbability(stage);
    const close_date = isOpenStage(stage) ? moving.close_date : today;
    moved = {
      ...moving,
      stage,
      probability,
      close_date,
      expected_revenue: expectedRevenueTotal([{ value: moving.value, probability }]),
      late: isLate({ stage, close_date }, today),
    };
  }

  const column = deals.filter((deal) => deal.stage === stage && deal.id !== dealId).sort(byPosition);
  const index = beforeId === null ? column.length : column.findIndex((deal) => deal.id === beforeId);
  column.splice(index === -1 ? column.length : index, 0, moved);
  const positions = new Map(column.map((deal, position) => [deal.id, position]));

  return deals.map((deal) => {
    const base = deal.id === dealId ? moved : deal;
    const position = positions.get(deal.id);
    return position === undefined ? base : { ...base, position };
  });
}

/** The card a drop lands above: the next card in the column's new order, or null for the bottom (PIPE-3). */
export function beforeIdFor(columnIds: number[], dealId: number): number | null {
  const index = columnIds.indexOf(dealId);
  return index === -1 ? null : (columnIds[index + 1] ?? null);
}
