import { ArrowLeftRight, Mail, Phone, StickyNote, UserCheck } from 'lucide-react';
import type { EntryType } from './queries';
import styles from './Timeline.module.css';

const ICONS = { note: StickyNote, call: Phone, email: Mail, stage_change: ArrowLeftRight, became_customer: UserCheck };
export const TYPE_NAMES: Record<EntryType, string> = {
  note: 'Note',
  call: 'Call',
  email: 'Email',
  stage_change: 'Stage change',
  became_customer: 'New customer',
};

export function EntryIcon({ type }: { type: EntryType }) {
  const Icon = ICONS[type];
  return (
    <span className={`${styles.icon} ${styles[type]}`} title={TYPE_NAMES[type]}>
      <Icon size={16} strokeWidth={1.75} aria-hidden="true" />
      <span className="sr-only">{TYPE_NAMES[type]}:</span>
    </span>
  );
}
