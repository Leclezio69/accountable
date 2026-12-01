import { Briefcase, Building, Check, LayoutDashboard, SquareKanban, Users } from 'lucide-react';
import { Link, NavLink } from 'react-router';
import styles from './Sidebar.module.css';

const SECTIONS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/organizations', label: 'Organizations', icon: Building, end: false },
  { to: '/contacts', label: 'Contacts', icon: Users, end: false },
  { to: '/deals', label: 'Deals', icon: Briefcase, end: false },
  { to: '/pipeline', label: 'Pipeline', icon: SquareKanban, end: false },
];

/** The five sections in order, with the current one marked (UI-1). */
export function Sidebar() {
  return (
    <aside className={styles.sidebar}>
      <div className={styles.inner}>
        <Link to="/" className={styles.brand} aria-label="Accountable, go to the dashboard">
          <span className={styles.mark} aria-hidden="true">
            <Check size={18} strokeWidth={2.5} />
          </span>
          Accountable
        </Link>
        <nav aria-label="Main">
          <ul className={styles.list}>
            {SECTIONS.map(({ to, label, icon: Icon, end }) => (
              <li key={to}>
                <NavLink to={to} end={end} className={styles.item}>
                  <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
                  {label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </aside>
  );
}
