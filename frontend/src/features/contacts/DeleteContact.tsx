import { useState } from 'react';
import { toast } from 'sonner';
import { DeleteConfirm } from '../../components/DeleteConfirm';
import { errorMessage } from '../../lib/api';
import { plural } from '../../lib/format';
import { useContactImpact, useDeleteContact } from './queries';

interface DeleteContactProps {
  contact: { id: number; name: string };
  onClose: () => void;
  onDeleted?: () => void;
}

/** "This also deletes 6 activities. 2 deals will have no main contact." (TBL-5, CON-5) */
export function DeleteContact({ contact, onClose, onDeleted }: DeleteContactProps) {
  const remove = useDeleteContact();
  const { data: impact, error: impactError } = useContactImpact(contact.id, remove.isIdle || remove.isError);
  const [error, setError] = useState<string | null>(null);

  let consequences: string | undefined;
  if (impact) {
    const parts = [
      impact.activities > 0 ? `This also deletes ${plural(impact.activities, 'activity', 'activities')}.` : '',
      impact.deals > 0 ? `${plural(impact.deals, 'deal')} will have no main contact.` : '',
    ].filter(Boolean);
    consequences = parts.length ? parts.join(' ') : 'Nothing else is deleted.';
  }

  const confirm = async () => {
    try {
      await remove.mutateAsync(contact.id);
      toast.success(`Deleted ${contact.name}`);
      onDeleted?.();
      onClose();
    } catch (failure) {
      setError(errorMessage(failure));
    }
  };

  return (
    <DeleteConfirm
      open
      onOpenChange={(open) => !open && onClose()}
      title="Delete contact"
      name={contact.name}
      consequences={consequences}
      busy={remove.isPending}
      error={error ?? (impactError ? errorMessage(impactError) : null)}
      onConfirm={confirm}
    />
  );
}
