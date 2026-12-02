import { useState } from 'react';
import { toast } from 'sonner';
import { DeleteConfirm } from '../../components/DeleteConfirm';
import { errorMessage } from '../../lib/api';
import { listCounts } from '../../lib/format';
import { useDeleteOrganization, useOrganizationImpact } from './queries';

interface DeleteOrganizationProps {
  organization: { id: number; name: string };
  onClose: () => void;
  onDeleted?: () => void;
}

/** "This also deletes 4 contacts, 3 deals and 27 activities." (TBL-5, ORG-5) */
export function DeleteOrganization({ organization, onClose, onDeleted }: DeleteOrganizationProps) {
  const remove = useDeleteOrganization();
  const { data: impact, error: impactError } = useOrganizationImpact(organization.id, remove.isIdle || remove.isError);
  const [error, setError] = useState<string | null>(null);

  const linked =
    impact &&
    listCounts([
      [impact.contacts, 'contact'],
      [impact.deals, 'deal'],
      [impact.activities, 'activity', 'activities'],
    ]);
  const consequences = impact ? (linked ? `This also deletes ${linked}.` : 'Nothing else is deleted.') : undefined;

  const confirm = async () => {
    try {
      await remove.mutateAsync(organization.id);
      toast.success(`Deleted ${organization.name}`);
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
      title="Delete organization"
      name={organization.name}
      consequences={consequences}
      busy={remove.isPending}
      error={error ?? (impactError ? errorMessage(impactError) : null)}
      onConfirm={confirm}
    />
  );
}
