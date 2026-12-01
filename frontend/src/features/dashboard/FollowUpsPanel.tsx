import { FollowUpList } from '../activities/FollowUpList';
import type { Dashboard } from './queries';
import styles from './Dashboard.module.css';

/** Every follow-up not done, grouped, each with a Done tick. The list scrolls inside the panel (DASH-6). */
export function FollowUpsPanel({ dashboard }: { dashboard: Dashboard }) {
  return (
    <section className={`panel ${styles.listPanel}`} aria-labelledby="follow-ups-title">
      <div className="panel-head">
        <h2 id="follow-ups-title" className="panel-title">
          Follow-ups
        </h2>
        <span className="muted">{dashboard.follow_ups.length} to do</span>
      </div>
      <div className={styles.scroll}>
        <FollowUpList followUps={dashboard.follow_ups} today={dashboard.today} />
      </div>
    </section>
  );
}
