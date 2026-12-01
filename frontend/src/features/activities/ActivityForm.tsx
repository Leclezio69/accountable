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
  const [state, setState] = useState<ActivityFormState>({
    type: entry.type as ActivityType,
    description: entry.description,
    when: toLocalInputValue(entry.occurred_at),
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
          occurred_at: state.when ? fromLocalInputValue(state.when) : undefined,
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
