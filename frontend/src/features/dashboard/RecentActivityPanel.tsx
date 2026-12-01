import { formatDateTime } from '../../lib/format';
import { EntryIcon } from '../activities/EntryIcon';
import { where } from '../activities/Where';
import type { Dashboard } from './queries';
import styles from './Dashboard.module.css';

/** The 15 newest timeline entries of any kind, including stage changes, each linking to its contact or deal (DASH-7). */
export function RecentActivityPanel({ dashboard }: { dashboard: Dashboard }) {
  return (
    <section className={`panel ${styles.listPanel}`} aria-labelledby="recent-title">
      <div className="panel-head">
        <h2 id="recent-title" className="panel-title">
          Recent activity
        </h2>
      </div>
      <div className={styles.scroll}>
        {dashboard.recent.length === 0 ? (
          <p className="muted">Nothing logged yet.</p>
        ) : (
          <ol className={styles.activity} aria-label="Recent activity">
            {dashboard.recent.map((entry) => (
              <li key={entry.id}>
                <EntryIcon type={entry.type} />
                <div>
                  <p>{entry.description}</p>
                  <p className={styles.activityMeta}>
                    {where(entry, {})} · <span className="num">{formatDateTime(entry.occurred_at)}</span>
                  </p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}
