import { ArrowLeft, Pencil, Plus, Trash } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ModeToggle } from '../../components/ModeToggle';
import { NotFound } from '../../components/NotFound';
import { errorMessage, isNotFound } from '../../lib/api';
import { displayWebsite, formatCount, formatMoney } from '../../lib/format';
import { useRecordId } from '../../lib/route';
import { Timeline } from '../activities/Timeline';
import { ContactForm } from '../contacts/ContactForm';
import { ContactList } from '../contacts/ContactList';
import { DealForm } from '../deals/DealForm';
import { DealList } from '../deals/DealList';
import { DeleteOrganization } from './DeleteOrganization';
import { OrganizationForm } from './OrganizationForm';
import { useOrganization } from './queries';

type Dialog = 'edit' | 'delete' | 'contact' | 'deal';

export function OrganizationPage() {
  const id = useRecordId();
  if (id === null) return <NotFound kind="organization" backTo="/organizations" backLabel="Back to organizations" />;
  return <OrganizationRecord id={id} />;
}

/** Its details, contacts, deals and one timeline of everything logged on them (ORG-3, ORG-4). */
function OrganizationRecord({ id }: { id: number }) {
  const { data: organization, isPending, error } = useOrganization(id);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const navigate = useNavigate();

  if (isPending)
    return (
      <div className="page-message">
        <p className="muted">Loading…</p>
        <ModeToggle />
      </div>
    );
  if (isNotFound(error))
    return <NotFound kind="organization" backTo="/organizations" backLabel="Back to organizations" />;
  // A failed refresh keeps the last data, so it stays on screen (UI-4).
  if (!organization)
    return (
      <div className="page-message">
        <p role="alert">{errorMessage(error)}</p>
        <ModeToggle />
      </div>
    );

  const close = () => setDialog(null);

  return (
    <article>
      <header className="panel record-header">
        <Link to="/organizations" className="back-link">
          <ArrowLeft size={16} aria-hidden="true" />
          Organizations
        </Link>
        <div className="record-title-row">
          <h1 className="page-title">{organization.name}</h1>
          <div className="record-actions">
            <button type="button" className="button button-secondary" onClick={() => setDialog('contact')}>
              <Plus size={18} aria-hidden="true" />
              Add contact
            </button>
            <button type="button" className="button button-secondary" onClick={() => setDialog('deal')}>
              <Plus size={18} aria-hidden="true" />
              Add deal
            </button>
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
            <dt>Industry</dt>
            <dd>{organization.industry ?? 'Not set'}</dd>
          </div>
          <div>
            <dt>Website</dt>
            <dd>
              {organization.website ? (
                <a href={organization.website} target="_blank" rel="noreferrer">
                  {displayWebsite(organization.website)}
                </a>
              ) : (
                'Not set'
              )}
            </dd>
          </div>
          <div>
            <dt>Contacts</dt>
            <dd className="num">{formatCount(organization.contact_count)}</dd>
          </div>
          <div>
            <dt>Open deals</dt>
            <dd className="num">{formatCount(organization.open_deal_count)}</dd>
          </div>
          <div>
            <dt>Open value</dt>
            <dd className="num">{formatMoney(organization.open_value)}</dd>
          </div>
        </dl>
      </header>

      <div className="record-columns">
        <div className="record-stack">
          {organization.notes && (
            <section className="panel" aria-labelledby="notes-title">
              <h2 id="notes-title" className="panel-title panel-head">
                Notes
              </h2>
              <p className="notes-text">{organization.notes}</p>
            </section>
          )}
          <section className="panel" aria-labelledby="contacts-title">
            <div className="panel-head">
              <h2 id="contacts-title" className="panel-title">
                Contacts
              </h2>
              <span className="muted num">{organization.contacts.length}</span>
            </div>
            <ContactList contacts={organization.contacts} />
          </section>
          <section className="panel" aria-labelledby="deals-title">
            <div className="panel-head">
              <h2 id="deals-title" className="panel-title">
                Deals
              </h2>
              <span className="muted num">{organization.deals.length}</span>
            </div>
            <DealList deals={organization.deals} empty="No deals yet." />
          </section>
        </div>
        <section className="panel" aria-labelledby="timeline-title">
          <div className="panel-head">
            <h2 id="timeline-title" className="panel-title">
              Timeline
            </h2>
            <span className="muted">Everything logged on its contacts and deals</span>
          </div>
          <Timeline owner="organizations" id={id} />
        </section>
      </div>

      {dialog === 'edit' && <OrganizationForm organization={organization} onClose={close} />}
      {dialog === 'contact' && <ContactForm defaultOrganizationId={id} onClose={close} />}
      {dialog === 'deal' && <DealForm defaultOrganizationId={id} onClose={close} />}
      {dialog === 'delete' && (
        <DeleteOrganization organization={organization} onClose={close} onDeleted={() => navigate('/organizations')} />
      )}
    </article>
  );
}
