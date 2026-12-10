import { ArrowLeft, Pencil, Trash } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { LateBadge, StageBadge } from '../../components/Badge';
import { ModeToggle } from '../../components/ModeToggle';
import { NotFound } from '../../components/NotFound';
import { errorMessage, isNotFound } from '../../lib/api';
import { formatDate, formatMoney, formatPercent } from '../../lib/format';
import { useRecordId } from '../../lib/route';
import { ActivityComposer } from '../activities/ActivityComposer';
import { Timeline } from '../activities/Timeline';
import { DealForm } from './DealForm';
import { DeleteDeal } from './DeleteDeal';
import { useDeal } from './queries';

export function DealPage() {
  const id = useRecordId();
  if (id === null) return <NotFound kind="deal" backTo="/deals" backLabel="Back to deals" />;
  return <DealRecord id={id} />;
}

/** Its details, expected revenue, any Late badge, links to its organization and main contact, and its timeline (DEAL-5). */
function DealRecord({ id }: { id: number }) {
  const { data: deal, isPending, error } = useDeal(id);
  const [dialog, setDialog] = useState<'edit' | 'delete' | null>(null);
  const navigate = useNavigate();

  if (isPending)
    return (
      <div className="page-message">
        <p className="muted">Loading…</p>
        <ModeToggle />
      </div>
    );
  if (isNotFound(error)) return <NotFound kind="deal" backTo="/deals" backLabel="Back to deals" />;
  // A failed refresh keeps the last data, so it stays on screen (UI-4).
  if (!deal)
    return (
      <div className="page-message">
        <p role="alert">{errorMessage(error)}</p>
        <ModeToggle />
      </div>
    );

  return (
    <article>
      <header className="panel record-header">
        <Link to="/deals" className="back-link">
          <ArrowLeft size={16} aria-hidden="true" />
          Deals
        </Link>
        <div className="record-title-row">
          <h1 className="page-title">{deal.name}</h1>
          <StageBadge stage={deal.stage} />
          {deal.late && <LateBadge />}
          <div className="record-actions">
            <button type="button" className="button button-secondary" onClick={() => setDialog('edit')}>
              <Pencil size={16} aria-hidden="true" />
              Edit
            </button>
            <button type="button" className="button button-danger" onClick={() => setDialog('delete')}>
              <Trash size={16} aria-hidden="true" />
              Delete
            </button>
            <ModeToggle />
          </div>
        </div>
        <dl className="facts">
          <div>
            <dt>Organization</dt>
            <dd>
              <Link to={`/organizations/${deal.organization_id}`}>{deal.organization_name}</Link>
            </dd>
          </div>
          <div>
            <dt>Main contact</dt>
            <dd>
              {deal.main_contact_id ? (
                <Link to={`/contacts/${deal.main_contact_id}`}>{deal.main_contact_name}</Link>
              ) : (
                'None'
              )}
            </dd>
          </div>
          <div>
            <dt>Value</dt>
            <dd className="num">{formatMoney(deal.value)}</dd>
          </div>
          <div>
            <dt>Probability</dt>
            <dd className="num">{formatPercent(deal.probability)}</dd>
          </div>
          <div>
            <dt>Expected revenue</dt>
            <dd className="num">{formatMoney(deal.expected_revenue)}</dd>
          </div>
          <div>
            <dt>Close date</dt>
            <dd className={`num ${deal.late ? 'overdue-text' : ''}`}>{formatDate(deal.close_date)}</dd>
          </div>
        </dl>
      </header>

      <div className="record-columns">
        <div className="record-stack">
          <section className="panel" aria-labelledby="details-title">
            <h2 id="details-title" className="panel-title panel-head">
              Details
            </h2>
            <dl className="facts">
              <div>
                <dt>Stage</dt>
                <dd>
                  <StageBadge stage={deal.stage} />
                </dd>
              </div>
              <div>
                <dt>Furthest stage reached</dt>
                <dd>
                  <StageBadge stage={deal.furthest_stage} />
                </dd>
              </div>
            </dl>
            {deal.late && (
              <p className="overdue-text" style={{ marginTop: 16 }}>
                This deal is past its close date. Edit it to set a new date or move it to Won or Lost.
              </p>
            )}
          </section>
        </div>
        <section className="panel" aria-labelledby="timeline-title">
          <ActivityComposer on={{ deal_id: id }} />
          <div className="panel-head">
            <h2 id="timeline-title" className="panel-title">
              Timeline
            </h2>
          </div>
          <Timeline owner="deals" id={id} here={{ deal: id }} />
        </section>
      </div>

      {dialog === 'edit' && <DealForm deal={deal} onClose={() => setDialog(null)} />}
      {dialog === 'delete' && (
        <DeleteDeal deal={deal} onClose={() => setDialog(null)} onDeleted={() => navigate('/deals')} />
      )}
    </article>
  );
}
