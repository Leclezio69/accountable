import { Link } from 'react-router';
import { LateBadge, StageBadge } from '../../components/Badge';
import { formatDate, formatMoney } from '../../lib/format';
import type { Deal } from './queries';

/** Deals linked to an organization or a contact, with stage, value and close date (ORG-3, CON-4). */
export function DealList({ deals, empty }: { deals: Deal[]; empty: string }) {
  if (deals.length === 0) return <p className="empty-note">{empty}</p>;
  return (
    <ul className="linked-list">
      {deals.map((deal) => (
        <li key={deal.id}>
          <Link to={`/deals/${deal.id}`} className="list-link">
            {deal.name}
          </Link>
          <span className="num">{formatMoney(deal.value)}</span>
          <span className="linked-sub">
            <StageBadge stage={deal.stage} />
            <span className={`num ${deal.late ? 'overdue-text' : ''}`}>Closes {formatDate(deal.close_date)}</span>
            {deal.late && <LateBadge />}
          </span>
        </li>
      ))}
    </ul>
  );
}
