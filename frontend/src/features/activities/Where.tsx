import type { ReactNode } from 'react';
import { Link } from 'react-router';
import type { Entry } from './queries';

export interface Here {
  contact?: number;
  deal?: number;
}

/** "on Website redesign" or "with Dana Ortiz", or null when the entry was logged on the record whose page this is (ACT-2). */
export function where(entry: Entry, here: Here): ReactNode {
  if (entry.deal && entry.deal.id !== here.deal) {
    return (
      <>
        on <Link to={`/deals/${entry.deal.id}`}>{entry.deal.name}</Link>
      </>
    );
  }
  if (entry.contact && entry.contact.id !== here.contact) {
    return (
      <>
        with <Link to={`/contacts/${entry.contact.id}`}>{entry.contact.name}</Link>
      </>
    );
  }
  return null;
}
