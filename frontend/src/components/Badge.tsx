import { Clock } from 'lucide-react';
import { STAGE_INFO, STATUS_INFO, type Stage, type Status } from '../lib/stages';
import styles from './Badge.module.css';

/** A stage's name on its tint with a dot, or filled for Won and Lost. */
export function StageBadge({ stage }: { stage: Stage }) {
  return <Pill look={stage} label={STAGE_INFO[stage].name} />;
}

/** Lead, Qualified and Customer use the same badges as New, Qualified and Won. */
export function StatusBadge({ status }: { status: Status }) {
  return <Pill look={STATUS_INFO[status].badge} label={STATUS_INFO[status].name} />;
}

function Pill({ look, label }: { look: Stage; label: string }) {
  const filled = look === 'won' || look === 'lost';
  return (
    <span className={`${styles.badge} ${styles[look]}`}>
      {!filled && <span className={styles.dot} aria-hidden="true" />}
      {label}
    </span>
  );
}

/** The word and a clock, so colour is never the only signal (A11Y-4). */
export function LateBadge() {
  return (
    <span className={styles.late}>
      <Clock size={13} strokeWidth={2.25} aria-hidden="true" />
      Late
    </span>
  );
}
