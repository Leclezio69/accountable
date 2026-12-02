import { useState } from 'react';
import { toast } from 'sonner';
import { Field } from '../../components/Field';
import { RecordDialog } from '../../components/RecordDialog';
import { formErrors, type FieldErrors } from '../../lib/api';
import { useOrganizations, useSaveOrganization, type Organization, type OrganizationInput } from './queries';

const FIELDS = ['name', 'website', 'industry', 'notes'] as const;

interface OrganizationFormProps {
  /** Edits this organization, or adds one when it's left out. */
  organization?: Organization;
  onClose: () => void;
  onSaved?: (organization: Organization) => void;
}

export function OrganizationForm({ organization, onClose, onSaved }: OrganizationFormProps) {
  const [input, setInput] = useState<OrganizationInput>({
    name: organization?.name ?? '',
    website: organization?.website ?? '',
    industry: organization?.industry ?? '',
    notes: organization?.notes ?? '',
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const save = useSaveOrganization();
  const { data: organizations = [] } = useOrganizations();
  // ORG-1: suggest the industries already in use.
  const industries = [...new Set(organizations.map((o) => o.industry).filter((i): i is string => Boolean(i)))].sort();

  const set = (field: keyof OrganizationInput) => (event: { target: { value: string } }) =>
    setInput((current) => ({ ...current, [field]: event.target.value }));

  const submit = async () => {
    try {
      const saved = await save.mutateAsync({ id: organization?.id, input });
      toast.success(organization ? `Saved ${saved.name}` : `Added ${saved.name}`);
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
      title={organization ? 'Edit organization' : 'Add organization'}
      submitLabel={organization ? 'Save changes' : 'Add organization'}
      busy={save.isPending}
      error={message}
      onSubmit={submit}
    >
      <div className="wide">
        <Field label="Name" required error={errors.name}>
          {(control) => (
            <input {...control} value={input.name} onChange={set('name')} maxLength={200} autoComplete="off" />
          )}
        </Field>
      </div>
      <Field label="Website" error={errors.website}>
        {(control) => (
          <input
            {...control}
            value={input.website}
            onChange={set('website')}
            placeholder="www.example.com"
            autoComplete="off"
          />
        )}
      </Field>
      <Field label="Industry" error={errors.industry}>
        {(control) => (
          <>
            <input
              {...control}
              value={input.industry}
              onChange={set('industry')}
              list="industry-suggestions"
              autoComplete="off"
            />
            <datalist id="industry-suggestions">
              {industries.map((industry) => (
                <option key={industry} value={industry} />
              ))}
            </datalist>
          </>
        )}
      </Field>
      <div className="wide">
        <Field label="Notes" error={errors.notes}>
          {(control) => <textarea {...control} value={input.notes} onChange={set('notes')} rows={3} />}
        </Field>
      </div>
    </RecordDialog>
  );
}
