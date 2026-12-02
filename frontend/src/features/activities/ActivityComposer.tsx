import { useEffect, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { formErrors, type FieldErrors } from '../../lib/api';
import { fromLocalInputValue, toLocalInputValue } from '../../lib/dates';
import { ACTIVITY_FIELDS, ActivityFields, type ActivityFormState } from './ActivityFields';
import { useLogActivity } from './queries';
import styles from './ActivityComposer.module.css';

const blank = (): ActivityFormState => ({
  type: 'note',
  description: '',
  when: toLocalInputValue(new Date()),
  follow_up_date: '',
});

/** How often "When" catches up with the clock until it's changed by hand. */
const CLOCK_TICK_MS = 10_000;

/** Logs a note, call or email on this contact or deal, at the top of its timeline (ACT-1). */
export function ActivityComposer({ on }: { on: { contact_id: number } | { deal_id: number } }) {
  const [state, setState] = useState<ActivityFormState>(blank);
  // "When" is now by default: it follows the clock, and the server stamps the entry, until it's changed by hand.
  const [whenByHand, setWhenByHand] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const log = useLogActivity();

  useEffect(() => {
    if (whenByHand) return;
    const timer = setInterval(() => {
      const now = toLocalInputValue(new Date());
      setState((s) => (s.when === now ? s : { ...s, when: now }));
    }, CLOCK_TICK_MS);
    return () => clearInterval(timer);
  }, [whenByHand]);

  const change = (next: ActivityFormState) => {
    if (next.when !== state.when) setWhenByHand(true);
    setState(next);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (log.isPending) return;
    try {
      await log.mutateAsync({
        ...on,
        type: state.type,
        description: state.description,
        occurred_at: whenByHand ? (state.when ? fromLocalInputValue(state.when) : '') : undefined,
        follow_up_date: state.follow_up_date || null,
      });
      toast.success('Activity logged');
      setState(blank());
      setWhenByHand(false);
      setErrors({});
      setMessage(null);
    } catch (error) {
      const result = formErrors(error, ACTIVITY_FIELDS);
      setErrors(result.fields);
      setMessage(result.message);
    }
  };

  return (
    <form className={styles.composer} onSubmit={submit} noValidate aria-label="Log activity">
      <h2 className="panel-title">Log activity</h2>
      <div className={styles.fields}>
        <ActivityFields state={state} onChange={change} errors={errors} />
      </div>
      {message && (
        <p className={styles.error} role="alert">
          {message}
        </p>
      )}
      <div className={styles.actions}>
        <button type="submit" className="button button-primary" disabled={log.isPending}>
          {log.isPending ? 'Logging…' : 'Log activity'}
        </button>
      </div>
    </form>
  );
}
