import { useState } from 'react';
import { toast } from 'sonner';
import { Field } from '../../components/Field';
import { RecordDialog } from '../../components/RecordDialog';
import { formErrors, type FieldErrors } from '../../lib/api';
import { plural } from '../../lib/format';
import { STATUS_INFO, STATUSES, type Status } from '../../lib/stages';
import { useOrganizations } from '../organizations/queries';
import { useContact, useSaveContact, type Contact, type ContactInput } from './queries';

const FIELDS = ['name', 'email', 'phone', 'job_title', 'organization_id', 'status'] as const;

type TextField = 'name' | 'email' | 'phone' | 'job_title';

interface ContactFormProps {
  /** Edits this contact, or adds one when it's left out. */
  contact?: Contact;
  /** For Add contact on an organization's page (ORG-4). */
  defaultOrganizationId?: number | null;
  onClose: () => void;
  onSaved?: (contact: Contact) => void;
}

export function ContactForm({ contact, defaultOrganizationId = null, onClose, onSaved }: ContactFormProps) {
  const [input, setInput] = useState<ContactInput>(() => initialInput(contact, defaultOrganizationId));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const save = useSaveContact();
  const moveWarning = useMoveWarning(contact, input.organization_id);

  const change = (changes: Partial<ContactInput>) => setInput((current) => ({ ...current, ...changes }));
  const set = (field: TextField) => (event: { target: { value: string } }) => change({ [field]: event.target.value });

  const submit = async () => {
    try {
      const saved = await save.mutateAsync({ id: contact?.id, input });
      toast.success(contact ? `Saved ${saved.name}` : `Added ${saved.name}`);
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
      title={contact ? 'Edit contact' : 'Add contact'}
      submitLabel={contact ? 'Save changes' : 'Add contact'}
      busy={save.isPending}
      error={message}
      onSubmit={submit}
    >
      <Field label="Name" required error={errors.name}>
        {(control) => <input {...control} value={input.name} onChange={set('name')} autoComplete="off" />}
      </Field>
      <Field label="Job title" error={errors.job_title}>
        {(control) => <input {...control} value={input.job_title} onChange={set('job_title')} autoComplete="off" />}
      </Field>
      <Field label="Email" error={errors.email}>
        {(control) => (
          <input {...control} type="email" value={input.email} onChange={set('email')} autoComplete="off" />
        )}
      </Field>
      <Field label="Phone" error={errors.phone}>
        {(control) => <input {...control} type="tel" value={input.phone} onChange={set('phone')} autoComplete="off" />}
      </Field>
      <OrganizationField
        value={input.organization_id}
        error={errors.organization_id}
        warning={moveWarning}
        onChange={(organization_id) => change({ organization_id })}
      />
      <StatusField value={input.status} error={errors.status} onChange={(status) => change({ status })} />
    </RecordDialog>
  );
}

function initialInput(contact: Contact | undefined, defaultOrganizationId: number | null): ContactInput {
  if (!contact)
    return { name: '', email: '', phone: '', job_title: '', organization_id: defaultOrganizationId, status: 'lead' };
  return {
    name: contact.name,
    email: contact.email ?? '',
    phone: contact.phone ?? '',
    job_title: contact.job_title ?? '',
    organization_id: contact.organization_id,
    status: contact.status,
  };
}

/** CON-6: says before saving how many deals will lose this contact as their main contact. */
function useMoveWarning(contact: Contact | undefined, organizationId: number | null): string | undefined {
  const { data: detail } = useContact(contact?.id ?? null);
  if (!contact || organizationId === contact.organization_id) return undefined;
  const losing = (detail?.deals ?? []).filter((deal) => deal.organization_id !== organizationId).length;
  if (losing === 0) return undefined;
  return `${contact.name} will stop being the main contact on ${plural(losing, 'deal')} at their current organization.`;
}

interface OrganizationFieldProps {
  value: number | null;
  error?: string;
  warning?: string;
  onChange: (organizationId: number | null) => void;
}

function OrganizationField({ value, error, warning, onChange }: OrganizationFieldProps) {
  const { data: organizations = [] } = useOrganizations();
  return (
    <Field label="Organization" error={error} hint={warning ? <span role="status">{warning}</span> : undefined}>
      {(control) => (
        <select
          {...control}
          value={value ?? ''}
          onChange={(event) => onChange(event.target.value ? Number(event.target.value) : null)}
        >
          <option value="">No organization</option>
          {organizations.map((organization) => (
            <option key={organization.id} value={organization.id}>
              {organization.name}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}

interface StatusFieldProps {
  value: Status;
  error?: string;
  onChange: (status: Status) => void;
}

function StatusField({ value, error, onChange }: StatusFieldProps) {
  return (
    <Field label="Status" required error={error}>
      {(control) => (
        <select {...control} value={value} onChange={(event) => onChange(event.target.value as Status)}>
          {STATUSES.map((status) => (
            <option key={status} value={status}>
              {STATUS_INFO[status].name}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}
