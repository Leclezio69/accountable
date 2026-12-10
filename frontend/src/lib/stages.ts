// Stages and statuses, with their names, colours and usual probabilities (spec 2.7, STG-1).

export type Stage = 'new' | 'qualified' | 'proposal' | 'negotiation' | 'won' | 'lost';
export type OpenStage = 'new' | 'qualified' | 'proposal' | 'negotiation';
export type Status = 'lead' | 'qualified' | 'customer';

export const STAGES: Stage[] = ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost'];
export const OPEN_STAGES: OpenStage[] = ['new', 'qualified', 'proposal', 'negotiation'];
/** The funnel's steps. Lost isn't a stage reached. */
export const FUNNEL_STAGES: Stage[] = ['new', 'qualified', 'proposal', 'negotiation', 'won'];

interface StageInfo {
  name: string;
  /** The fill, for dots, bars and chart areas. */
  color: string;
  /** The light fill behind Midnight text, such as a badge or a column header. */
  tint: string;
  usualProbability: number;
}

export const STAGE_INFO: Record<Stage, StageInfo> = {
  new: { name: 'New', color: 'var(--sea-green)', tint: 'var(--sea-green-tint)', usualProbability: 10 },
  qualified: { name: 'Qualified', color: 'var(--marigold)', tint: 'var(--marigold-tint)', usualProbability: 25 },
  proposal: { name: 'Proposal', color: 'var(--coral)', tint: 'var(--coral-tint)', usualProbability: 50 },
  negotiation: { name: 'Negotiation', color: 'var(--cerulean)', tint: 'var(--cerulean-tint)', usualProbability: 75 },
  won: { name: 'Won', color: 'var(--won-fill)', tint: 'var(--won-fill)', usualProbability: 100 },
  lost: { name: 'Lost', color: 'var(--lost-fill)', tint: 'var(--lost-fill)', usualProbability: 0 },
};

export const STATUSES: Status[] = ['lead', 'qualified', 'customer'];

export const STATUS_INFO: Record<Status, { name: string; plural: string; badge: Stage }> = {
  lead: { name: 'Lead', plural: 'Leads', badge: 'new' },
  qualified: { name: 'Qualified', plural: 'Qualified', badge: 'qualified' },
  customer: { name: 'Customer', plural: 'Customers', badge: 'won' },
};

export function isOpenStage(stage: Stage): stage is OpenStage {
  return (OPEN_STAGES as Stage[]).includes(stage);
}

export function usualProbability(stage: Stage): number {
  return STAGE_INFO[stage].usualProbability;
}

export function stageName(stage: Stage): string {
  return STAGE_INFO[stage].name;
}
