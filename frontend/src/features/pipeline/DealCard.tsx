import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Link, useNavigate } from 'react-router';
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
      <Link to={`/deals/${deal.id}`} className={styles.cardName} draggable={false}>
        {deal.name}
      </Link>
      <span className={styles.cardOrg}>{deal.organization_name}</span>
      <div className={styles.cardFoot}>
        <span className={`num ${styles.cardDate} ${deal.late ? styles.lateDate : ''}`}>{formatDate(deal.close_date)}</span>
        <span className={styles.meter} aria-label={`Probability of close ${deal.probability}%`}>
          <span className={styles.meterTrack} aria-hidden="true">
            <span
              className={styles.meterFill}
              style={{ width: `${deal.probability}%`, background: open ? STAGE_INFO[deal.stage].color : 'var(--ink-muted)' }}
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
 * the deal (PIPE-3). Keyboard users open the deal by its link and change the stage in its form (spec 2.8).
 */
export function DealCard({ deal }: { deal: Deal }) {
  const { setNodeRef, listeners, transform, transition, isDragging } = useSortable({ id: deal.id });
  const navigate = useNavigate();
  return (
    <li
      ref={setNodeRef}
      className={`${styles.card} ${isDragging ? styles.placeholder : ''}`}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      data-deal-id={deal.id}
      {...listeners}
      onClick={(event) => {
        if (!(event.target as HTMLElement).closest('a')) navigate(`/deals/${deal.id}`);
      }}
    >
      <DealCardBody deal={deal} />
    </li>
  );
}
