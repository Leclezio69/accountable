import { useState } from 'react';
import { toast } from 'sonner';
import { DeleteConfirm } from '../../components/DeleteConfirm';
import { errorMessage } from '../../lib/api';
import { plural } from '../../lib/format';
import { useDealImpact, useDeleteDeal } from './queries';

interface DeleteDealProps {
  deal: { id: number; name: string };
  onClose: () => void;
  onDeleted?: () => void;
}

/** "This also deletes 9 activities." (TBL-5, DEAL-7) */
export function DeleteDeal({ deal, onClose, onDeleted }: DeleteDealProps) {
  const remove = useDeleteDeal();
  const { data: impact, error: impactError } = useDealImpact(deal.id, remove.isIdle || remove.isError);
  const [error, setError] = useState<string | null>(null);
  const consequences = impact
    ? impact.activities > 0
      ? `This also deletes ${plural(impact.activities, 'activity', 'activities')}.`
      : 'Nothing else is deleted.'
    : undefined;

  const confirm = async () => {
    try {
      await remove.mutateAsync(deal.id);
      toast.success(`Deleted ${deal.name}`);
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
      title="Delete deal"
      name={deal.name}
      consequences={consequences}
      busy={remove.isPending}
      error={error ?? (impactError ? errorMessage(impactError) : null)}
      onConfirm={confirm}
    />
  );
}
