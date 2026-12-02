import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { Plus } from 'lucide-react';
import { formatMoney } from '../../lib/format';
import { isOpenStage, STAGE_INFO, type Stage } from '../../lib/stages';
import type { Deal } from '../deals/queries';
import type { Totals } from './board';
import { DealCard } from './DealCard';
import styles from './Pipeline.module.css';

interface ColumnProps {
  stage: Stage;
  /** The card ids in order. dnd-kit needs the same array between renders while nothing has moved. */
  ids: number[];
  deals: Deal[];
  totals: Totals;
  onAdd: () => void;
}

/** One stage: a tinted header with its count, value and expected revenue, then its cards (PIPE-1, PIPE-4, PIPE-5). */
export function Column({ stage, ids, deals, totals, onAdd }: ColumnProps) {
  const { setNodeRef } = useDroppable({ id: stage });
  const info = STAGE_INFO[stage];
  const open = isOpenStage(stage);
  return (
    // The whole column is the drop target, header included.
    <section ref={setNodeRef} className={styles.column} aria-label={info.name} data-stage={stage}>
      <header
        className={`${styles.columnHead} ${styles[`head_${stage}`]}`}
        style={open ? { background: info.tint } : undefined}
      >
        <div className={styles.columnTitle}>
          <h2>{info.name}</h2>
          <span className={`num ${styles.columnCount}`} aria-label={`${totals.count} deals`}>
            {totals.count}
          </span>
          <button
            type="button"
            className={`icon-button ${styles.addButton}`}
            aria-label={`Add deal in ${info.name}`}
            onClick={onAdd}
          >
            <Plus size={18} aria-hidden="true" />
          </button>
        </div>
        <span className={`num ${styles.columnValue}`} data-testid="column-value">
          {formatMoney(totals.value)}
        </span>
        <span className={styles.columnExpected}>
          <span className="num" data-testid="column-expected">
            {formatMoney(totals.expected)}
          </span>{' '}
          expected
        </span>
        {!open && <p className={styles.columnNote}>Closed in the last 90 days</p>}
      </header>
      <SortableContext id={stage} items={ids} strategy={verticalListSortingStrategy}>
        <ol className={styles.cards} aria-label={`${info.name} deals`}>
          {deals.map((deal) => (
            <DealCard key={deal.id} deal={deal} />
          ))}
        </ol>
      </SortableContext>
    </section>
  );
}
