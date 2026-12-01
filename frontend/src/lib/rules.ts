// Rules the screens apply to data they already hold. The backend has the same rules in backend/rules.py, and
// both sides are tested against shared/rule-cases.json.

import { addDays } from './dates';
import { isOpenStage, type Stage } from './stages';

interface Valued {
  value: number;
  probability: number;
}

/** Sum of value x probability / 100, rounded once on the total, with halves going up (DEAL-4). */
export function expectedRevenueTotal(deals: Valued[]): number {
  const total = deals.reduce((sum, deal) => sum + deal.value * deal.probability, 0);
  return Math.floor((total + 50) / 100);
}

export function totalValue(deals: { value: number }[]): number {
  return deals.reduce((sum, deal) => sum + deal.value, 0);
}

/** Open and past its close date (DEAL-3). Dates are YYYY-MM-DD strings. */
export function isLate(deal: { stage: Stage; close_date: string }, today: string): boolean {
  return isOpenStage(deal.stage) && deal.close_date < today;
}

export type FollowUpState = 'done' | 'overdue' | 'today' | 'upcoming';

/** Overdue when not done and before today, due today, or upcoming (ACT-4). */
export function followUpState(followUp: { follow_up_date: string; done: boolean }, today: string): FollowUpState {
  if (followUp.done) return 'done';
  if (followUp.follow_up_date < today) return 'overdue';
  if (followUp.follow_up_date === today) return 'today';
  return 'upcoming';
}

export type FollowUpGroupId = 'overdue' | 'today' | 'next7' | 'later';

export const FOLLOW_UP_GROUPS: { id: FollowUpGroupId; label: string }[] = [
  { id: 'overdue', label: 'Overdue' },
  { id: 'today', label: 'Today' },
  { id: 'next7', label: 'Next 7 days' },
  { id: 'later', label: 'Later' },
];

/** The dashboard's group for a follow-up date (DASH-6). Next 7 days runs from tomorrow to a week today. */
export function followUpGroup(date: string, today: string): FollowUpGroupId {
  if (date < today) return 'overdue';
  if (date === today) return 'today';
  if (date <= addDays(today, 7)) return 'next7';
  return 'later';
}

/** Follow-ups in their groups, in group order, leaving out empty groups. */
export function groupFollowUps<T extends { follow_up_date: string }>(
  followUps: T[],
  today: string,
): { id: FollowUpGroupId; label: string; items: T[] }[] {
  return FOLLOW_UP_GROUPS.map((group) => ({
    ...group,
    items: followUps.filter((item) => followUpGroup(item.follow_up_date, today) === group.id),
  })).filter((group) => group.items.length > 0);
}
