import { useState } from 'react';
import { toast } from 'sonner';
import { RecordDialog } from '../../components/RecordDialog';
import { formErrors, type FieldErrors } from '../../lib/api';
import { fromLocalInputValue, toLocalInputValue } from '../../lib/dates';
import { ACTIVITY_FIELDS, ActivityFields, type ActivityFormState } from './ActivityFields';
import { useEditActivity, type ActivityType, type Entry } from './queries';
import styles from './Timeline.module.css';

/** Edits an activity: type, description, when, follow-up date and done (ACT-3). */
export function ActivityForm({ entry, onClose }: { entry: Entry; onClose: () => void }) {
  const [initialWhen] = useState(() => toLocalInputValue(entry.occurred_at));
  const [state, setState] = useState<ActivityFormState>({
    type: entry.type as ActivityType,
    description: entry.description,
    when: initialWhen,
    follow_up_date: entry.follow_up_date ?? '',
  });
  const [done, setDone] = useState(entry.done);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const edit = useEditActivity();

  const submit = async () => {
    try {
      await edit.mutateAsync({
        id: entry.id,
        input: {
          type: state.type,
          description: state.description,
          // The field shows minutes only, so the time is sent only when it's changed. Otherwise an edit would
          // drop the seconds and could move the entry below others logged in the same minute.
          // Cleared, it's sent empty, so the server says what's wrong next to the field.
          occurred_at: state.when === initialWhen ? undefined : state.when ? fromLocalInputValue(state.when) : '',
          follow_up_date: state.follow_up_date || null,
          done,
        },
      });
      toast.success('Activity saved');
      onClose();
    } catch (error) {
      const result = formErrors(error, ACTIVITY_FIELDS);
      setErrors(result.fields);
      setMessage(result.message);
    }
  };

  return (
    <RecordDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title="Edit activity"
      submitLabel="Save changes"
      busy={edit.isPending}
      error={message}
      onSubmit={submit}
    >
      <ActivityFields state={state} onChange={setState} errors={errors} />
      {state.follow_up_date && (
        <label className={`${styles.done} wide`}>
          <input type="checkbox" checked={done} onChange={(event) => setDone(event.target.checked)} />
          Follow-up done
        </label>
      )}
    </RecordDialog>
  );
}
