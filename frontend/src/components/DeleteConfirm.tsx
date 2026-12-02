import * as AlertDialog from '@radix-ui/react-alert-dialog';
import { useRef } from 'react';
import styles from './Dialog.module.css';

interface DeleteConfirmProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Such as "Delete organization". */
  title: string;
  /** The record's name. */
  name: string;
  /** What else will happen, with counts. Undefined while the counts load. */
  consequences?: string;
  busy?: boolean;
  error?: string | null;
  onConfirm: () => void;
}

/** Names the record and says what else will happen. Nothing changes until it's confirmed, and Cancel has focus first (TBL-5). */
export function DeleteConfirm({
  open,
  onOpenChange,
  title,
  name,
  consequences,
  busy = false,
  error,
  onConfirm,
}: DeleteConfirmProps) {
  const opener = useRef<HTMLElement | null>(null);
  return (
    // While deleting it stays open, so a delete that fails can still say so (UI-4).
    <AlertDialog.Root open={open} onOpenChange={(next) => (next || !busy) && onOpenChange(next)}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className={styles.overlay} />
        <AlertDialog.Content
          className={`${styles.content} ${styles.narrow}`}
          // Focus goes back to the button that opened it, when that button is still there (A11Y-3).
          onOpenAutoFocus={() => {
            opener.current = document.activeElement as HTMLElement | null;
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (opener.current?.isConnected) opener.current.focus();
          }}
        >
          <AlertDialog.Title className={styles.title}>{title}</AlertDialog.Title>
          <AlertDialog.Description className={styles.message}>
            {name} will be deleted. {consequences ?? 'Checking what else this affects…'}
          </AlertDialog.Description>
          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}
          <div className={styles.actions}>
            <AlertDialog.Cancel className="button button-secondary" disabled={busy}>
              Cancel
            </AlertDialog.Cancel>
            <button
              type="button"
              className="button button-danger"
              onClick={onConfirm}
              disabled={busy || consequences === undefined}
            >
              {busy ? 'Deleting…' : title}
            </button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
