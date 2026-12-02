import * as Dialog from '@radix-ui/react-dialog';
import { useRef, type FormEvent, type ReactNode } from 'react';
import styles from './Dialog.module.css';

interface RecordDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  submitLabel?: string;
  busy?: boolean;
  /** A message for the whole form, such as a failed save that isn't about one field. */
  error?: string | null;
  onSubmit: () => void;
  children: ReactNode;
}

/**
 * The Add and Edit form in a dialog (TBL-4). Radix traps focus, closes on Escape and returns focus to the button
 * that opened it (A11Y-3). Enter submits, because the fields sit in a real form.
 */
export function RecordDialog({
  open,
  onOpenChange,
  title,
  submitLabel = 'Save',
  busy = false,
  error,
  onSubmit,
  children,
}: RecordDialogProps) {
  const opener = useRef<HTMLElement | null>(null);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!busy) onSubmit();
  };

  return (
    // While saving it stays open, so a save that fails can still say so next to its fields (UI-4).
    <Dialog.Root open={open} onOpenChange={(next) => (next || !busy) && onOpenChange(next)}>
      <Dialog.Portal>
        <Dialog.Overlay className={styles.overlay} />
        <Dialog.Content
          className={styles.content}
          aria-describedby={undefined}
          // These dialogs open from ordinary buttons rather than a Radix trigger, so remember the button and
          // give it focus back on close (A11Y-3).
          onOpenAutoFocus={() => {
            opener.current = document.activeElement as HTMLElement | null;
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (opener.current?.isConnected) opener.current.focus();
          }}
        >
          <Dialog.Title className={styles.title}>{title}</Dialog.Title>
          <form className={styles.form} onSubmit={submit} noValidate>
            <div className={styles.fields}>{children}</div>
            {error && (
              <p className={styles.error} role="alert">
                {error}
              </p>
            )}
            <div className={styles.actions}>
              <Dialog.Close asChild>
                <button type="button" className="button button-secondary" disabled={busy}>
                  Cancel
                </button>
              </Dialog.Close>
              <button type="submit" className="button button-primary" disabled={busy}>
                {busy ? 'Saving…' : submitLabel}
              </button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
