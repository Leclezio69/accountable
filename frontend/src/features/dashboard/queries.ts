import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import type { OpenStage, Stage } from '../../lib/stages';
import type { Entry } from '../activities/queries';

export interface Totals {
  count: number;
  value: number;
  expected_revenue: number;
}

export interface MonthTotals {
  /** The first day of the month, YYYY-MM-DD. */
  month: string;
  count: number;
  value: number;
}

export interface FunnelStep {
  stage: Stage;
  count: number;
  value: number;
  /** The share of New's value that reached this step, as a whole percentage. */
  share: number;
}

/** Everything the dashboard shows, worked out by the server from the saved data (DASH-1 to DASH-7). */
export interface Dashboard {
  today: string;
  open_pipeline: Totals;
  by_stage: (Totals & { stage: OpenStage })[];
  won_this_month: MonthTotals;
  won_last_month: MonthTotals;
  follow_up_counts: { overdue: number; due_today: number };
  won_by_month: MonthTotals[];
  funnel: FunnelStep[];
  follow_ups: Entry[];
  recent: Entry[];
}

/** Fetched again every time the dashboard opens, so a deal won elsewhere shows up straight away (DASH-8). */
export function useDashboard() {
  return useQuery({
    queryKey: ['dashboard'],
    queryFn: ({ signal }) => api.get<Dashboard>('/dashboard', signal),
    refetchOnMount: 'always',
  });
}
