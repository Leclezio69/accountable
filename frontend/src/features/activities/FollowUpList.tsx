import { Clock } from 'lucide-react';
import { useId } from 'react';
import { formatDate } from '../../lib/format';
import { groupFollowUps } from '../../lib/rules';
import { useSetDone, type Entry } from './queries';
import styles from './FollowUpList.module.css';
import { where } from './Where';

/** Every follow-up that isn't done, grouped as Overdue, Today, Next 7 days and Later, each with a Done tick (DASH-6). */
export function FollowUpList({ followUps, today }: { followUps: Entry[]; today: string }) {
  const setDone = useSetDone();
  const baseId = useId();
  const groups = groupFollowUps(
    followUps.filter(
      (entry): entry is Entry & { follow_up_date: string } => entry.follow_up_date !== null && !entry.done,
    ),
    today,
  );

  if (groups.length === 0) return <p className={styles.quiet}>No follow-ups to do.</p>;

  return (
    <div className={styles.groups}>
      {groups.map((group) => {
        const overdue = group.id === 'overdue';
        return (
          <section key={group.id} aria-labelledby={`${baseId}-${group.id}`}>
            <h3 id={`${baseId}-${group.id}`} className={`${styles.heading} ${overdue ? styles.overdue : ''}`}>
              {overdue && <Clock size={15} aria-hidden="true" />}
              {group.label}
              <span className={`num ${styles.count}`}>{group.items.length}</span>
            </h3>
            <ul>
              {group.items.map((entry) => {
                const id = `${baseId}-done-${entry.id}`;
                return (
                  <li key={entry.id} className={styles.item}>
                    <input
                      id={id}
                      type="checkbox"
                      checked={entry.done}
                      onChange={(event) => setDone.mutate({ entry, done: event.target.checked })}
                    />
                    <div className={styles.text}>
                      <label htmlFor={id} className={styles.description}>
                        <span className="sr-only">Mark done: </span>
                        {entry.description}
                      </label>
                      <span className={styles.on}>{where(entry, {})}</span>
                      <span className={`num ${styles.due} ${overdue ? styles.overdue : ''}`}>
                        {overdue && <Clock size={14} aria-hidden="true" />}
                        {formatDate(entry.follow_up_date)}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
