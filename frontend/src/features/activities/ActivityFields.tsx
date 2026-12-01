import { Field } from '../../components/Field';
import type { FieldErrors } from '../../lib/api';
import type { ActivityType } from './queries';

export interface ActivityFormState {
  type: ActivityType;
  description: string;
  /** A datetime-local value, in local time. */
  when: string;
  follow_up_date: string;
}

export const ACTIVITY_FIELDS = ['type', 'description', 'occurred_at', 'follow_up_date'] as const;

const TYPES: { value: ActivityType; label: string }[] = [
  { value: 'note', label: 'Note' },
  { value: 'call', label: 'Call' },
  { value: 'email', label: 'Email' },
];

interface ActivityFieldsProps {
  state: ActivityFormState;
  onChange: (state: ActivityFormState) => void;
  errors: FieldErrors;
}

/** The fields an activity has, shared by the composer and the edit form (ACT-1, ACT-3). */
export function ActivityFields({ state, onChange, errors }: ActivityFieldsProps) {
  const set = (field: keyof ActivityFormState) => (event: { target: { value: string } }) =>
    onChange({ ...state, [field]: event.target.value });

  return (
    <>
      <Field label="Type" required error={errors.type}>
        {(control) => (
          <select {...control} value={state.type} onChange={set('type')}>
            {TYPES.map((type) => (
              <option key={type.value} value={type.value}>
                {type.label}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field label="When" required error={errors.occurred_at}>
        {(control) => <input {...control} type="datetime-local" value={state.when} onChange={set('when')} />}
      </Field>
      <div className="wide">
        <Field label="Description" required error={errors.description}>
          {(control) => <textarea {...control} rows={2} value={state.description} onChange={set('description')} />}
        </Field>
      </div>
      <Field label="Follow-up date" error={errors.follow_up_date}>
        {(control) => <input {...control} type="date" value={state.follow_up_date} onChange={set('follow_up_date')} />}
      </Field>
    </>
  );
}
