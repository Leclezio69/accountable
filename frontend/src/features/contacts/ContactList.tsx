import { Link } from 'react-router';
import { StatusBadge } from '../../components/Badge';
import type { Contact } from './queries';

/** An organization's contacts (ORG-3). */
export function ContactList({ contacts }: { contacts: Contact[] }) {
  if (contacts.length === 0) return <p className="empty-note">No contacts yet.</p>;
  return (
    <ul className="linked-list">
      {contacts.map((contact) => (
        <li key={contact.id}>
          <Link to={`/contacts/${contact.id}`} className="list-link">
            {contact.name}
          </Link>
          <StatusBadge status={contact.status} />
          {contact.job_title && <span className="linked-sub">{contact.job_title}</span>}
        </li>
      ))}
    </ul>
  );
}
