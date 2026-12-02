import { Clock, Pencil, Trash } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { DeleteConfirm } from '../../components/DeleteConfirm';
import { errorMessage } from '../../lib/api';
import { todayString } from '../../lib/dates';
import { formatDate, formatDateTime } from '../../lib/format';
import { followUpState } from '../../lib/rules';
import { ActivityForm } from './ActivityForm';
import { EntryIcon } from './EntryIcon';
import { useDeleteActivity, useSetDone, useTimeline, type Entry, type TimelineOwner } from './queries';
import styles from './Timeline.module.css';
import { where, type Here } from './Where';

interface TimelineProps {
  owner: TimelineOwner;
  id: number;
  /** The record whose page this is, so its own entries don't say where they were logged. */
  here?: Here;
}

/** Every entry, newest first, with follow-ups that can be ticked done, and Edit and Delete on activities (ACT-2 to ACT-4). */
export function Timeline({ owner, id, here = {} }: TimelineProps) {
  const { data: entries, isPending, error } = useTimeline(owner, id);
  const [editing, setEditing] = useState<Entry | null>(null);
  const [deleting, setDeleting] = useState<Entry | null>(null);
  const deleteActivity = useDeleteActivity();
  const setDone = useSetDone();
  const today = todayString();

  if (isPending) return <p className={styles.quiet}>Loading the timeline…</p>;
  // A failed refresh keeps the last entries, so they stay on screen (UI-4).
  if (!entries) return <p className={styles.quiet}>{errorMessage(error)}</p>;
  if (entries.length === 0) return <p className={styles.quiet}>Nothing logged yet.</p>;

  const confirmDelete = async () => {
    if (!deleting) return;
    try {
      await deleteActivity.mutateAsync(deleting.id);
      toast.success('Activity deleted');
      setDeleting(null);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  return (
    <>
      <ol className={styles.timeline} aria-label="Timeline">
        {entries.map((entry) => {
          const state = entry.follow_up_date
            ? followUpState({ follow_up_date: entry.follow_up_date, done: entry.done }, today)
            : null;
          const loggedOn = where(entry, here);
          return (
            <li key={entry.id} className={styles.entry}>
              <EntryIcon type={entry.type} />
              <div className={styles.body}>
                <p className={styles.description}>{entry.description}</p>
                <p className={styles.meta}>
                  {loggedOn}
                  {loggedOn && ' · '}
                  <time className="num" dateTime={entry.occurred_at}>
                    {formatDateTime(entry.occurred_at)}
                  </time>
                </p>
                {entry.follow_up_date && (
                  <div className={`${styles.followUp} ${state === 'overdue' ? styles.overdue : ''}`}>
                    <label className={styles.done}>
                      <input
                        type="checkbox"
                        checked={entry.done}
                        aria-label={`Mark done: ${entry.description}`}
                        onChange={(event) => setDone.mutate({ entry, done: event.target.checked })}
                      />
                      Done
                    </label>
                    <span className={styles.due}>
                      {state === 'overdue' && <Clock size={14} aria-hidden="true" />}
                      Follow up <span className="num">{formatDate(entry.follow_up_date)}</span>
                      {state === 'overdue' && <strong> · Overdue</strong>}
                      {state === 'today' && <strong> · Due today</strong>}
                    </span>
                  </div>
                )}
              </div>
              {!entry.automatic && (
                <div className={styles.actions}>
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={`Edit activity: ${entry.description}`}
                    onClick={() => setEditing(entry)}
                  >
                    <Pencil size={16} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="icon-button danger"
                    aria-label={`Delete activity: ${entry.description}`}
                    onClick={() => setDeleting(entry)}
                  >
                    <Trash size={16} aria-hidden="true" />
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {editing && <ActivityForm entry={editing} onClose={() => setEditing(null)} />}
      <DeleteConfirm
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Delete activity"
        name={deleting ? `"${deleting.description}"` : ''}
        consequences="Nothing else is deleted."
        busy={deleteActivity.isPending}
        onConfirm={confirmDelete}
      />
    </>
  );
}
