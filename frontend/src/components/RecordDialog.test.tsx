import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { RecordDialog } from './RecordDialog';

interface DialogProps {
  busy?: boolean;
  error?: string | null;
  submitLabel?: string;
  onSubmit?: () => void;
  onOpenChange?: (open: boolean) => void;
}

function openDialog({ busy, error, submitLabel, onSubmit = vi.fn(), onOpenChange = vi.fn() }: DialogProps = {}) {
  render(
    <RecordDialog
      open
      onOpenChange={onOpenChange}
      title="Edit deal"
      submitLabel={submitLabel}
      busy={busy}
      error={error}
      onSubmit={onSubmit}
    >
      <label htmlFor="deal-name">Name</label>
      <input id="deal-name" defaultValue="Fleet tracking pilot" />
    </RecordDialog>,
  );
  return { onSubmit, onOpenChange };
}

/** A page with an ordinary button that opens the dialog, the way the app's pages do. */
function PageWithDialog() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Edit Fleet tracking pilot
      </button>
      <RecordDialog open={open} onOpenChange={setOpen} title="Edit deal" onSubmit={() => setOpen(false)}>
        <label htmlFor="deal-name">Name</label>
        <input id="deal-name" defaultValue="Fleet tracking pilot" />
      </RecordDialog>
    </>
  );
}

/** An empty list whose Add button goes away once the first record is saved. */
function EmptyListWithDialog() {
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const save = () => {
    setSaved(true);
    setOpen(false);
  };
  return (
    <>
      {saved ? (
        <p>Fleet tracking pilot</p>
      ) : (
        <button type="button" onClick={() => setOpen(true)}>
          Add your first deal
        </button>
      )}
      <RecordDialog open={open} onOpenChange={setOpen} title="Add deal" onSubmit={save}>
        <label htmlFor="deal-name">Name</label>
        <input id="deal-name" defaultValue="Fleet tracking pilot" />
      </RecordDialog>
    </>
  );
}

describe('RecordDialog', () => {
  it('is named by its title and saves with Save by default', async () => {
    const { onSubmit } = openDialog();
    expect(screen.getByRole('dialog', { name: 'Edit deal' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('saves when Enter is pressed in a field', async () => {
    const { onSubmit } = openDialog({ submitLabel: 'Add deal' });
    await userEvent.type(screen.getByLabelText('Name'), '{Enter}');
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('shows a message for the whole form', () => {
    openDialog({ error: "Can't reach Accountable's server." });
    expect(screen.getByRole('alert')).toHaveTextContent("Can't reach Accountable's server.");
  });

  it('closes with Cancel or Escape', async () => {
    const onOpenChange = vi.fn();
    openDialog({ onOpenChange });
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    onOpenChange.mockClear();
    await userEvent.keyboard('{Escape}');
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("while saving, says so and can't be saved again or closed", async () => {
    const { onSubmit, onOpenChange } = openDialog({ busy: true });
    expect(screen.getByRole('button', { name: 'Saving…' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    await userEvent.type(screen.getByLabelText('Name'), '{Enter}');
    await userEvent.keyboard('{Escape}');
    expect(onSubmit).not.toHaveBeenCalled();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('gives focus back to the button that opened it', async () => {
    render(<PageWithDialog />);
    const opener = screen.getByRole('button', { name: 'Edit Fleet tracking pilot' });
    await userEvent.click(opener);
    expect(screen.getByRole('dialog', { name: 'Edit deal' })).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(opener).toHaveFocus();

    await userEvent.click(opener);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
  });

  it('leaves focus alone when the button that opened it is gone', async () => {
    render(<EmptyListWithDialog />);
    await userEvent.click(screen.getByRole('button', { name: 'Add your first deal' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByText('Fleet tracking pilot')).toBeInTheDocument();
    expect(document.body).toHaveFocus();
  });
});
