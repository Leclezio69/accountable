import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Link } from 'react-router';
import { LateBadge } from '../../components/Badge';
import { formatDate, formatMoney } from '../../lib/format';
import { isOpenStage, STAGE_INFO } from '../../lib/stages';
import type { Deal } from '../deals/queries';
import styles from './Pipeline.module.css';

/** Value first, then the name as a link and the organization, then the close date and probability (PIPE-2). */
export function DealCardBody({ deal }: { deal: Deal }) {
  const open = isOpenStage(deal.stage);
  return (
    <>
      <div className={styles.cardTop}>
        <span className={`num ${styles.cardValue}`}>{formatMoney(deal.value)}</span>
        {deal.late && <LateBadge />}
      </div>
      <Link to={`/deals/${deal.id}`} className={styles.cardLink} draggable={false}>
        {/* The space keeps the link's name readable as "Name Organization"; the grid doesn't show it. */}
        <span className={styles.cardName}>{deal.name}</span>{' '}
        <span className={styles.cardOrg}>{deal.organization_name}</span>
      </Link>
      <div className={styles.cardFoot}>
        <span className={`num ${styles.cardDate} ${deal.late ? styles.lateDate : ''}`}>
          {formatDate(deal.close_date)}
        </span>
        <span className={styles.meter} aria-label={`Probability of close ${deal.probability}%`}>
          <span className={styles.meterTrack} aria-hidden="true">
            <span
              className={styles.meterFill}
              style={{
                width: `${deal.probability}%`,
                background: open ? STAGE_INFO[deal.stage].color : 'var(--ink-muted)',
              }}
            />
          </span>
          <span className="num" aria-hidden="true">
            {deal.probability}%
          </span>
        </span>
      </div>
    </>
  );
}

/**
 * A card that can be dragged. A drag starts only after the pointer moves a few pixels, so a short click opens
 * the deal (PIPE-3). The card's link covers the whole card, so a click anywhere on it is a click on the link,
 * and keyboard users reach the same link with Tab. They change the stage in the deal's form (spec 2.8).
 */
export function DealCard({ deal }: { deal: Deal }) {
  const { setNodeRef, listeners, transform, transition, isDragging } = useSortable({ id: deal.id });
  return (
    <li
      ref={setNodeRef}
      className={`${styles.card} ${isDragging ? styles.placeholder : ''}`}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      data-deal-id={deal.id}
      {...listeners}
    >
      <DealCardBody deal={deal} />
    </li>
  );
}
