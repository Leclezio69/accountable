import { useState } from 'react';
import { toast } from 'sonner';
import { Field } from '../../components/Field';
import { RecordDialog } from '../../components/RecordDialog';
import { formErrors, type FieldErrors } from '../../lib/api';
import { addDays, todayString } from '../../lib/dates';
import { isOpenStage, STAGE_INFO, STAGES, usualProbability, type Stage } from '../../lib/stages';
import { useContacts } from '../contacts/queries';
import { useOrganizations } from '../organizations/queries';
import { useSaveDeal, type Deal, type DealInput } from './queries';

const FIELDS = ['name', 'organization_id', 'main_contact_id', 'stage', 'value', 'probability', 'close_date'] as const;

interface DealFormProps {
  /** Edits this deal, or adds one when it's left out. */
  deal?: Deal;
  /** For Add deal on an organization's page (ORG-4). */
  defaultOrganizationId?: number | null;
  /** For Add deal in a pipeline column (PIPE-5). */
  defaultStage?: Stage;
  onClose: () => void;
  onSaved?: (deal: Deal) => void;
}

interface FormState {
  name: string;
  organization_id: number | null;
  main_contact_id: number | null;
  stage: Stage;
  value: string;
  probability: string;
  close_date: string;
}

/** A number field's text as a number, or as typed when it isn't one, so the server can say what's wrong. */
function toNumber(text: string): number | string | null {
  const trimmed = text.trim();
  if (trimmed === '') return null;
  const number = Number(trimmed);
  return Number.isFinite(number) ? number : trimmed;
}

/** A new deal closes 30 days from today (DEAL-1), or today when it's added as Won or Lost. */
function defaultCloseDate(stage: Stage): string {
  return isOpenStage(stage) ? addDays(todayString(), 30) : todayString();
}

export function DealForm({
  deal,
  defaultOrganizationId = null,
  defaultStage = 'new',
  onClose,
  onSaved,
}: DealFormProps) {
  const [initial] = useState<FormState>(() => ({
    name: deal?.name ?? '',
    organization_id: deal ? deal.organization_id : defaultOrganizationId,
    main_contact_id: deal?.main_contact_id ?? null,
    stage: deal?.stage ?? defaultStage,
    value: deal ? String(deal.value) : '',
    probability: String(deal ? deal.probability : usualProbability(defaultStage)),
    close_date: deal?.close_date ?? defaultCloseDate(defaultStage),
  }));
  const [form, setForm] = useState<FormState>(initial);
  // Fields typed in by hand. They're sent even when they end up matching the deal, so a change of stage
  // doesn't replace them with the stage's usual figures (STG-1, STG-2).
  const [byHand, setByHand] = useState<ReadonlySet<keyof FormState>>(new Set());
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const save = useSaveDeal();
  const { data: organizations = [] } = useOrganizations();
  const { data: contacts = [] } = useContacts();
  // Only people at the chosen organization can be its main contact.
  const people =
    form.organization_id === null ? [] : contacts.filter((c) => c.organization_id === form.organization_id);

  const sends = (key: keyof FormState) => form[key] !== initial[key] || byHand.has(key);
  const typeIn = (key: 'probability' | 'close_date', value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    setByHand((keys) => new Set(keys).add(key));
  };

  // STG-2: moving into Won or Lost sets the close date to today, unless the same save sets one.
  const closingNow =
    deal !== undefined && form.stage !== deal.stage && !isOpenStage(form.stage) && !sends('close_date');

  const submit = async () => {
    const input: DealInput = {
      name: form.name,
      organization_id: form.organization_id,
      main_contact_id: form.main_contact_id,
      stage: form.stage,
      value: toNumber(form.value),
      probability: toNumber(form.probability),
      close_date: form.close_date || null,
    };
    // An edit sends only what changed or was typed in, so the server's stage rules fill in the rest (spec 2.4).
    const changed = deal
      ? (Object.fromEntries(
          Object.entries(input).filter(([key]) => sends(key as keyof FormState)),
        ) as Partial<DealInput>)
      : input;
    try {
      const saved = await save.mutateAsync({ id: deal?.id, input: changed });
      toast.success(deal ? `Saved ${saved.name}` : `Added ${saved.name}`);
      onSaved?.(saved);
      onClose();
    } catch (error) {
      const { fields, message } = formErrors(error, FIELDS);
      setErrors(fields);
      setMessage(message);
    }
  };

  return (
    <RecordDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={deal ? 'Edit deal' : 'Add deal'}
      submitLabel={deal ? 'Save changes' : 'Add deal'}
      busy={save.isPending}
      error={message}
      onSubmit={submit}
    >
      <div className="wide">
        <Field label="Name" required error={errors.name}>
          {(control) => (
            <input
              {...control}
              value={form.name}
              onChange={(event) => setForm((f) => ({ ...f, name: event.target.value }))}
              autoComplete="off"
            />
          )}
        </Field>
      </div>
      <Field label="Organization" required error={errors.organization_id}>
        {(control) => (
          <select
            {...control}
            value={form.organization_id ?? ''}
            onChange={(event) =>
              // Changing the organization clears the main contact (DEAL-1).
              setForm((f) => ({
                ...f,
                organization_id: event.target.value ? Number(event.target.value) : null,
                main_contact_id: null,
              }))
            }
          >
            <option value="">Choose an organization</option>
            {organizations.map((organization) => (
              <option key={organization.id} value={organization.id}>
                {organization.name}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field label="Main contact" error={errors.main_contact_id}>
        {(control) => (
          <select
            {...control}
            value={form.main_contact_id ?? ''}
            onChange={(event) =>
              setForm((f) => ({ ...f, main_contact_id: event.target.value ? Number(event.target.value) : null }))
            }
            disabled={form.organization_id === null}
          >
            <option value="">No main contact</option>
            {people.map((person) => (
              <option key={person.id} value={person.id}>
                {person.name}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field label="Stage" required error={errors.stage}>
        {(control) => (
          <select
            {...control}
            value={form.stage}
            onChange={(event) => {
              const stage = event.target.value as Stage;
              // STG-1: picking a stage fills in its usual probability, which can then be changed.
              setForm((f) => ({
                ...f,
                stage,
                probability: String(usualProbability(stage)),
                close_date:
                  !deal && f.close_date === defaultCloseDate(f.stage) ? defaultCloseDate(stage) : f.close_date,
              }));
            }}
          >
            {STAGES.map((stage) => (
              <option key={stage} value={stage}>
                {STAGE_INFO[stage].name}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field label="Value (US dollars)" required error={errors.value}>
        {(control) => (
          <input
            {...control}
            type="number"
            min={0}
            step={500}
            inputMode="numeric"
            value={form.value}
            onChange={(event) => setForm((f) => ({ ...f, value: event.target.value }))}
          />
        )}
      </Field>
      <Field label="Probability of close (%)" error={errors.probability}>
        {(control) => (
          <input
            {...control}
            type="number"
            min={0}
            max={100}
            step={1}
            inputMode="numeric"
            value={form.probability}
            onChange={(event) => typeIn('probability', event.target.value)}
          />
        )}
      </Field>
      <Field
        label="Close date"
        required
        error={errors.close_date}
        hint={closingNow ? 'Saving sets the close date to today, unless you change it here.' : undefined}
      >
        {(control) => (
          <input
            {...control}
            type="date"
            value={form.close_date}
            onChange={(event) => typeIn('close_date', event.target.value)}
          />
        )}
      </Field>
    </RecordDialog>
  );
}
