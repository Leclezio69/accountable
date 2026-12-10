import { ArrowLeft, Pencil, Trash } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { StatusBadge } from '../../components/Badge';
import { ModeToggle } from '../../components/ModeToggle';
import { NotFound } from '../../components/NotFound';
import { errorMessage, isNotFound } from '../../lib/api';
import { useRecordId } from '../../lib/route';
import { ActivityComposer } from '../activities/ActivityComposer';
import { Timeline } from '../activities/Timeline';
import { DealList } from '../deals/DealList';
import { ContactForm } from './ContactForm';
import { DeleteContact } from './DeleteContact';
import { useContact } from './queries';

export function ContactPage() {
  const id = useRecordId();
  if (id === null) return <NotFound kind="contact" backTo="/contacts" backLabel="Back to contacts" />;
  return <ContactRecord id={id} />;
}

/** Their details, organization, the deals where they're the main contact, and their timeline (CON-4). */
function ContactRecord({ id }: { id: number }) {
  const { data: contact, isPending, error } = useContact(id);
  const [dialog, setDialog] = useState<'edit' | 'delete' | null>(null);
  const navigate = useNavigate();

  if (isPending)
    return (
      <div className="page-message">
        <p className="muted">Loading…</p>
        <ModeToggle />
      </div>
    );
  if (isNotFound(error)) return <NotFound kind="contact" backTo="/contacts" backLabel="Back to contacts" />;
  // A failed refresh keeps the last data, so it stays on screen (UI-4).
  if (!contact)
    return (
      <div className="page-message">
        <p role="alert">{errorMessage(error)}</p>
        <ModeToggle />
      </div>
    );

  return (
    <article>
      <header className="panel record-header">
        <Link to="/contacts" className="back-link">
          <ArrowLeft size={16} aria-hidden="true" />
          Contacts
        </Link>
        <div className="record-title-row">
          <h1 className="page-title">{contact.name}</h1>
          <StatusBadge status={contact.status} />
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
            <dt>Job title</dt>
            <dd>{contact.job_title ?? 'Not set'}</dd>
          </div>
          <div>
            <dt>Organization</dt>
            <dd>
              {contact.organization_id ? (
                <Link to={`/organizations/${contact.organization_id}`}>{contact.organization_name}</Link>
              ) : (
                'No organization'
              )}
            </dd>
          </div>
          <div>
            <dt>Email</dt>
            <dd>{contact.email ? <a href={`mailto:${contact.email}`}>{contact.email}</a> : 'Not set'}</dd>
          </div>
          <div>
            <dt>Phone</dt>
            <dd>
              {contact.phone ? <a href={`tel:${contact.phone.replace(/[^\d+]/g, '')}`}>{contact.phone}</a> : 'Not set'}
            </dd>
          </div>
        </dl>
      </header>

      <div className="record-columns">
        <div className="record-stack">
          <section className="panel" aria-labelledby="deals-title">
            <div className="panel-head">
              <h2 id="deals-title" className="panel-title">
                Deals as main contact
              </h2>
              <span className="muted num">{contact.deals.length}</span>
            </div>
            <DealList deals={contact.deals} empty="Not the main contact on any deal." />
          </section>
        </div>
        <section className="panel" aria-labelledby="timeline-title">
          <ActivityComposer on={{ contact_id: id }} />
          <div className="panel-head">
            <h2 id="timeline-title" className="panel-title">
              Timeline
            </h2>
          </div>
          <Timeline owner="contacts" id={id} here={{ contact: id }} />
        </section>
      </div>

      {dialog === 'edit' && <ContactForm contact={contact} onClose={() => setDialog(null)} />}
      {dialog === 'delete' && (
        <DeleteContact contact={contact} onClose={() => setDialog(null)} onDeleted={() => navigate('/contacts')} />
      )}
    </article>
  );
}
