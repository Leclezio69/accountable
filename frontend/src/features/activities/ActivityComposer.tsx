import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { formErrors, type FieldErrors } from '../../lib/api';
import { fromLocalInputValue, toLocalInputValue } from '../../lib/dates';
import { ACTIVITY_FIELDS, ActivityFields, type ActivityFormState } from './ActivityFields';
import { useLogActivity } from './queries';
import styles from './ActivityComposer.module.css';

const blank = (): ActivityFormState => ({ type: 'note', description: '', when: toLocalInputValue(new Date()), follow_up_date: '' });

/** Logs a note, call or email on this contact or deal, at the top of its timeline (ACT-1). */
export function ActivityComposer({ on }: { on: { contact_id: number } | { deal_id: number } }) {
  const [state, setState] = useState<ActivityFormState>(blank);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const log = useLogActivity();

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (log.isPending) return;
    try {
      await log.mutateAsync({
        ...on,
        type: state.type,
        description: state.description,
        occurred_at: state.when ? fromLocalInputValue(state.when) : '',
        follow_up_date: state.follow_up_date || null,
      });
      toast.success('Activity logged');
      setState(blank());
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
        <ActivityFields state={state} onChange={setState} errors={errors} />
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
