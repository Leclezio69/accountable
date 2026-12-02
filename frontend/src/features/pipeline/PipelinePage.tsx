import { useState } from 'react';
import { PageHeader } from '../../components/PageHeader';
import { errorMessage } from '../../lib/api';
import { formatCount, formatMoney } from '../../lib/format';
import type { Stage } from '../../lib/stages';
import { DealForm } from '../deals/DealForm';
import { useDeals } from '../deals/queries';
import { openTotals } from './board';
// Board.tsx sits beside board.ts, and without the extension a case-insensitive file system finds board.ts.
import { Board } from './Board.tsx';
import styles from './Pipeline.module.css';

export function PipelinePage() {
  const { data: deals, isPending, error } = useDeals();
  const [adding, setAdding] = useState<Stage | null>(null);
  const open = deals ? openTotals(deals) : null;

  return (
    <>
      <PageHeader title="Pipeline">
        {open && (
          <dl className={styles.headFigures} aria-label="Open pipeline">
            <div>
              <dt>Open pipeline</dt>
              <dd className="num" data-testid="board-value">
                {formatMoney(open.value)}
              </dd>
            </div>
            <div>
              <dt>Expected revenue</dt>
              <dd className="num" data-testid="board-expected">
                {formatMoney(open.expected)}
              </dd>
            </div>
            <div>
              <dt>Open deals</dt>
              <dd className="num" data-testid="board-count">
                {formatCount(open.count)}
              </dd>
            </div>
          </dl>
        )}
      </PageHeader>
      {/* A failed refresh keeps the last data, so it stays on screen (UI-4). */}
      {!deals ? (
        isPending ? (
          <p className="muted">Loading the pipeline…</p>
        ) : (
          <p role="alert">{errorMessage(error)}</p>
        )
      ) : (
        <Board deals={deals} onAdd={setAdding} />
      )}
      {adding && <DealForm defaultStage={adding} onClose={() => setAdding(null)} />}
    </>
  );
}
