import { Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { StatusBadge } from '../../components/Badge';
import { DataTable, type Column } from '../../components/DataTable';
import { PageHeader } from '../../components/PageHeader';
import { errorMessage } from '../../lib/api';
import { formatCount } from '../../lib/format';
import { STATUS_INFO, STATUSES, type Status } from '../../lib/stages';
import { ContactForm } from './ContactForm';
import styles from './ContactsPage.module.css';
import { DeleteContact } from './DeleteContact';
import { useContacts, type Contact } from './queries';

type Dialog = { kind: 'add' } | { kind: 'edit'; contact: Contact } | { kind: 'delete'; contact: Contact };

function readStatus(value: string | null): Status | null {
  return STATUSES.includes(value as Status) ? (value as Status) : null;
}

export function ContactsPage() {
  const { data, isPending, error } = useContacts();
  const [dialog, setDialog] = useState<Dialog | null>(null);
  // CON-3: the filter lives in the page address, so Back and refresh keep it.
  const [params, setParams] = useSearchParams();
  const status = readStatus(params.get('status'));

  const counts = useMemo(() => {
    const byStatus: Record<Status, number> = { lead: 0, qualified: 0, customer: 0 };
    for (const contact of data ?? []) byStatus[contact.status] += 1;
    return byStatus;
  }, [data]);
  const shown = useMemo(
    () => (status ? (data ?? []).filter((c) => c.status === status) : (data ?? [])),
    [data, status],
  );

  // CON-2: Name, Status, Job title, Organization, Email and Phone. Search covers all but status.
  const columns = useMemo<Column<Contact>[]>(
    () => [
      {
        id: 'name',
        header: 'Name',
        value: (c) => c.name,
        searchable: true,
        cell: (c) => (
          <Link to={`/contacts/${c.id}`} className="list-link">
            {c.name}
          </Link>
        ),
      },
      {
        id: 'status',
        header: 'Status',
        value: (c) => STATUSES.indexOf(c.status),
        sort: 'number',
        cell: (c) => <StatusBadge status={c.status} />,
      },
      { id: 'job_title', header: 'Job title', value: (c) => c.job_title, searchable: true },
      {
        id: 'organization',
        header: 'Organization',
        value: (c) => c.organization_name,
        searchable: true,
        cell: (c) => c.organization_id && <Link to={`/organizations/${c.organization_id}`}>{c.organization_name}</Link>,
      },
      {
        id: 'email',
        header: 'Email',
        value: (c) => c.email,
        searchable: true,
        cell: (c) => c.email && <a href={`mailto:${c.email}`}>{c.email}</a>,
      },
      {
        id: 'phone',
        header: 'Phone',
        value: (c) => c.phone,
        searchable: true,
        cell: (c) => c.phone && <span className={styles.phone}>{c.phone}</span>,
      },
    ],
    [],
  );

  const choose = (next: Status | null) => {
    setParams(next ? { status: next } : {});
  };

  const filter = (
    <div className={styles.segments} role="group" aria-label="Filter by status">
      {[null, ...STATUSES].map((option) => {
        const label = option ? STATUS_INFO[option].plural : 'All';
        const count = option ? counts[option] : (data?.length ?? 0);
        return (
          <button
            key={option ?? 'all'}
            type="button"
            className={styles.segment}
            aria-pressed={status === option}
            onClick={() => choose(option)}
          >
            {label}
            <span className={`num ${styles.count}`}>{formatCount(count)}</span>
          </button>
        );
      })}
    </div>
  );

  return (
    <>
      <PageHeader title="Contacts" meta={data ? formatCount(data.length) : undefined}>
        <button type="button" className="button button-primary" onClick={() => setDialog({ kind: 'add' })}>
          <Plus size={18} aria-hidden="true" />
          Add contact
        </button>
      </PageHeader>
      {/* A failed refresh keeps the last data, so it stays on screen (UI-4). */}
      {!data ? (
        isPending ? (
          <p className="muted">Loading contacts…</p>
        ) : (
          <p role="alert">{errorMessage(error)}</p>
        )
      ) : (
        <DataTable
          data={shown}
          columns={columns}
          rowKey={(c) => c.id}
          rowLabel={(c) => c.name}
          noun={{ one: 'contact', many: 'contacts' }}
          toolbar={filter}
          filterKey={status ?? 'all'}
          filteredEmptyMessage={
            status && data.length > 0 ? `No ${STATUS_INFO[status].plural.toLowerCase()} yet.` : undefined
          }
          onAdd={() => setDialog({ kind: 'add' })}
          onEdit={(contact) => setDialog({ kind: 'edit', contact })}
          onDelete={(contact) => setDialog({ kind: 'delete', contact })}
        />
      )}
      {dialog?.kind === 'add' && <ContactForm onClose={() => setDialog(null)} />}
      {dialog?.kind === 'edit' && <ContactForm contact={dialog.contact} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'delete' && <DeleteContact contact={dialog.contact} onClose={() => setDialog(null)} />}
    </>
  );
}
