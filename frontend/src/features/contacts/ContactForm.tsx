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

interface ContactFormProps {
  /** Edits this contact, or adds one when it's left out. */
  contact?: Contact;
  /** For Add contact on an organization's page (ORG-4). */
  defaultOrganizationId?: number | null;
  onClose: () => void;
  onSaved?: (contact: Contact) => void;
}

export function ContactForm({ contact, defaultOrganizationId = null, onClose, onSaved }: ContactFormProps) {
  const [input, setInput] = useState<ContactInput>({
    name: contact?.name ?? '',
    email: contact?.email ?? '',
    phone: contact?.phone ?? '',
    job_title: contact?.job_title ?? '',
    organization_id: contact ? contact.organization_id : defaultOrganizationId,
    status: contact?.status ?? 'lead',
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const save = useSaveContact();
  const { data: organizations = [] } = useOrganizations();
  const { data: detail } = useContact(contact?.id ?? null);

  // CON-6: say before saving how many deals will lose this contact as their main contact.
  const losing =
    contact && input.organization_id !== contact.organization_id
      ? (detail?.deals ?? []).filter((deal) => deal.organization_id !== input.organization_id).length
      : 0;

  const set = (field: 'name' | 'email' | 'phone' | 'job_title') => (event: { target: { value: string } }) =>
    setInput((current) => ({ ...current, [field]: event.target.value }));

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
        {(control) => <input {...control} type="email" value={input.email} onChange={set('email')} autoComplete="off" />}
      </Field>
      <Field label="Phone" error={errors.phone}>
        {(control) => <input {...control} type="tel" value={input.phone} onChange={set('phone')} autoComplete="off" />}
      </Field>
      <Field
        label="Organization"
        error={errors.organization_id}
        hint={
          losing > 0 ? (
            <span role="status">
              {contact!.name} will stop being the main contact on {plural(losing, 'deal')} at their current organization.
            </span>
          ) : undefined
        }
      >
        {(control) => (
          <select
            {...control}
            value={input.organization_id ?? ''}
            onChange={(event) =>
              setInput((current) => ({ ...current, organization_id: event.target.value ? Number(event.target.value) : null }))
            }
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
      <Field label="Status" required error={errors.status}>
        {(control) => (
          <select
            {...control}
            value={input.status}
            onChange={(event) => setInput((current) => ({ ...current, status: event.target.value as Status }))}
          >
            {STATUSES.map((status) => (
              <option key={status} value={status}>
                {STATUS_INFO[status].name}
              </option>
            ))}
          </select>
        )}
      </Field>
    </RecordDialog>
  );
}
