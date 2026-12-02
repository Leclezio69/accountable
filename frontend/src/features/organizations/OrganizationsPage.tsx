import { Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { DataTable, type Column } from '../../components/DataTable';
import { PageHeader } from '../../components/PageHeader';
import { errorMessage } from '../../lib/api';
import { displayWebsite, formatCount, formatMoney } from '../../lib/format';
import { DeleteOrganization } from './DeleteOrganization';
import { OrganizationForm } from './OrganizationForm';
import { useOrganizations, type Organization } from './queries';

type Dialog =
  { kind: 'add' } | { kind: 'edit'; organization: Organization } | { kind: 'delete'; organization: Organization };

export function OrganizationsPage() {
  const { data, isPending, error } = useOrganizations();
  const [dialog, setDialog] = useState<Dialog | null>(null);

  // ORG-2: Name, Industry, Website, Contacts, Open deals and Open value. Search covers name, industry and website.
  const columns = useMemo<Column<Organization>[]>(
    () => [
      {
        id: 'name',
        header: 'Name',
        value: (o) => o.name,
        searchable: true,
        cell: (o) => (
          <Link to={`/organizations/${o.id}`} className="list-link">
            {o.name}
          </Link>
        ),
      },
      { id: 'industry', header: 'Industry', value: (o) => o.industry, searchable: true },
      {
        id: 'website',
        header: 'Website',
        value: (o) => o.website,
        searchable: true,
        cell: (o) =>
          o.website && (
            <a href={o.website} target="_blank" rel="noreferrer">
              {displayWebsite(o.website)}
            </a>
          ),
      },
      {
        id: 'contacts',
        header: 'Contacts',
        value: (o) => o.contact_count,
        numeric: true,
        cell: (o) => formatCount(o.contact_count),
      },
      {
        id: 'open_deals',
        header: 'Open deals',
        value: (o) => o.open_deal_count,
        numeric: true,
        cell: (o) => formatCount(o.open_deal_count),
      },
      {
        id: 'open_value',
        header: 'Open value',
        value: (o) => o.open_value,
        numeric: true,
        cell: (o) => formatMoney(o.open_value),
      },
    ],
    [],
  );

  return (
    <>
      <PageHeader title="Organizations" meta={data ? formatCount(data.length) : undefined}>
        <button type="button" className="button button-primary" onClick={() => setDialog({ kind: 'add' })}>
          <Plus size={18} aria-hidden="true" />
          Add organization
        </button>
      </PageHeader>
      {/* A failed refresh keeps the last data, so it stays on screen (UI-4). */}
      {!data ? (
        isPending ? (
          <p className="muted">Loading organizations…</p>
        ) : (
          <p role="alert">{errorMessage(error)}</p>
        )
      ) : (
        <DataTable
          data={data}
          columns={columns}
          rowKey={(o) => o.id}
          rowLabel={(o) => o.name}
          noun={{ one: 'organization', many: 'organizations' }}
          onAdd={() => setDialog({ kind: 'add' })}
          onEdit={(organization) => setDialog({ kind: 'edit', organization })}
          onDelete={(organization) => setDialog({ kind: 'delete', organization })}
        />
      )}
      {dialog?.kind === 'add' && <OrganizationForm onClose={() => setDialog(null)} />}
      {dialog?.kind === 'edit' && (
        <OrganizationForm organization={dialog.organization} onClose={() => setDialog(null)} />
      )}
      {dialog?.kind === 'delete' && (
        <DeleteOrganization organization={dialog.organization} onClose={() => setDialog(null)} />
      )}
    </>
  );
}
