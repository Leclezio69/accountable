import { Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { LateBadge, StageBadge } from '../../components/Badge';
import { DataTable, type Column } from '../../components/DataTable';
import { PageHeader } from '../../components/PageHeader';
import { errorMessage } from '../../lib/api';
import { formatCount, formatDate, formatMoney, formatPercent } from '../../lib/format';
import { STAGES } from '../../lib/stages';
import { DealForm } from './DealForm';
import styles from './DealsPage.module.css';
import { DeleteDeal } from './DeleteDeal';
import { useDeals, type Deal } from './queries';

type Dialog = { kind: 'add' } | { kind: 'edit'; deal: Deal } | { kind: 'delete'; deal: Deal };

export function DealsPage() {
  const { data, isPending, error } = useDeals();
  const [dialog, setDialog] = useState<Dialog | null>(null);

  // DEAL-2: the columns, with search over name, organization and main contact. DEAL-3: late deals stand out.
  const columns = useMemo<Column<Deal>[]>(
    () => [
      {
        id: 'name',
        header: 'Name',
        value: (d) => d.name,
        searchable: true,
        cell: (d) => (
          <Link to={`/deals/${d.id}`} className="list-link">
            {d.name}
          </Link>
        ),
      },
      {
        id: 'organization',
        header: 'Organization',
        value: (d) => d.organization_name,
        searchable: true,
        cell: (d) => <Link to={`/organizations/${d.organization_id}`}>{d.organization_name}</Link>,
      },
      {
        id: 'main_contact',
        header: 'Main contact',
        value: (d) => d.main_contact_name,
        searchable: true,
        cell: (d) => d.main_contact_id && <Link to={`/contacts/${d.main_contact_id}`}>{d.main_contact_name}</Link>,
      },
      {
        id: 'stage',
        header: 'Stage',
        value: (d) => STAGES.indexOf(d.stage),
        sort: 'number',
        cell: (d) => <StageBadge stage={d.stage} />,
      },
      { id: 'value', header: 'Value', value: (d) => d.value, numeric: true, cell: (d) => formatMoney(d.value) },
      {
        id: 'probability',
        header: 'Probability',
        value: (d) => d.probability,
        numeric: true,
        cell: (d) => formatPercent(d.probability),
      },
      {
        id: 'expected',
        header: 'Expected revenue',
        value: (d) => d.expected_revenue,
        numeric: true,
        cell: (d) => formatMoney(d.expected_revenue),
      },
      {
        id: 'close_date',
        header: 'Close date',
        value: (d) => d.close_date,
        numeric: true,
        sort: 'text',
        cell: (d) => (
          <span className={styles.close}>
            {d.late && <LateBadge />}
            <span className={d.late ? 'overdue-text' : undefined}>{formatDate(d.close_date)}</span>
          </span>
        ),
      },
    ],
    [],
  );

  return (
    <>
      <PageHeader title="Deals" meta={data ? formatCount(data.length) : undefined}>
        <button type="button" className="button button-primary" onClick={() => setDialog({ kind: 'add' })}>
          <Plus size={18} aria-hidden="true" />
          Add deal
        </button>
      </PageHeader>
      {/* A failed refresh keeps the last data, so it stays on screen (UI-4). */}
      {!data ? (
        isPending ? (
          <p className="muted">Loading deals…</p>
        ) : (
          <p role="alert">{errorMessage(error)}</p>
        )
      ) : (
        <DataTable
          data={data}
          columns={columns}
          rowKey={(d) => d.id}
          rowLabel={(d) => d.name}
          noun={{ one: 'deal', many: 'deals' }}
          onAdd={() => setDialog({ kind: 'add' })}
          onEdit={(deal) => setDialog({ kind: 'edit', deal })}
          onDelete={(deal) => setDialog({ kind: 'delete', deal })}
        />
      )}
      {dialog?.kind === 'add' && <DealForm onClose={() => setDialog(null)} />}
      {dialog?.kind === 'edit' && <DealForm deal={dialog.deal} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'delete' && <DeleteDeal deal={dialog.deal} onClose={() => setDialog(null)} />}
    </>
  );
}
