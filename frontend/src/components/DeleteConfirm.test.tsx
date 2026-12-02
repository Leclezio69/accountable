import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { listCounts } from '../lib/format';
import { DeleteConfirm } from './DeleteConfirm';

describe('DeleteConfirm', () => {
  it('names the record and gives the counts', () => {
    render(
      <DeleteConfirm
        open
        onOpenChange={() => {}}
        title="Delete organization"
        name="Brightpath Logistics"
        consequences={`This also deletes ${listCounts([
          [4, 'contact'],
          [3, 'deal'],
          [27, 'activity', 'activities'],
        ])}.`}
        onConfirm={() => {}}
      />,
    );
    const dialog = screen.getByRole('alertdialog', { name: 'Delete organization' });
    expect(dialog).toHaveTextContent(
      'Brightpath Logistics will be deleted. This also deletes 4 contacts, 3 deals and 27 activities.',
    );
  });

  it('gives Cancel focus first, and changes nothing until confirmed', async () => {
    const onConfirm = vi.fn();
    const onOpenChange = vi.fn();
    render(
      <DeleteConfirm
        open
        onOpenChange={onOpenChange}
        title="Delete deal"
        name="Fleet tracking pilot"
        consequences="This also deletes 9 activities."
        onConfirm={onConfirm}
      />,
    );
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onConfirm).not.toHaveBeenCalled();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("can't be confirmed until the counts have loaded", async () => {
    const onConfirm = vi.fn();
    render(<DeleteConfirm open onOpenChange={() => {}} title="Delete deal" name="Fleet" onConfirm={onConfirm} />);
    expect(screen.getByRole('button', { name: 'Delete deal' })).toBeDisabled();
  });
});

describe('listCounts', () => {
  it('joins counts and leaves out zeros', () => {
    expect(
      listCounts([
        [1, 'contact'],
        [0, 'deal'],
        [2, 'activity', 'activities'],
      ]),
    ).toBe('1 contact and 2 activities');
    expect(listCounts([[0, 'contact']])).toBe('');
    expect(listCounts([[9, 'activity', 'activities']])).toBe('9 activities');
  });
});

describe('DeleteConfirm while deleting', () => {
  it("can't be closed until the delete has finished, so a failure is still shown", async () => {
    const onOpenChange = vi.fn();
    render(
      <DeleteConfirm
        open
        onOpenChange={onOpenChange}
        title="Delete deal"
        name="Fleet tracking pilot"
        consequences="This also deletes 9 activities."
        busy
        onConfirm={() => {}}
      />,
    );
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    await userEvent.keyboard('{Escape}');
    expect(onOpenChange).not.toHaveBeenCalled();
  });
});

/** A list row with a Delete button that opens the dialog, and goes away once the record is deleted. */
function RowWithDelete() {
  const [open, setOpen] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const confirm = () => {
    setDeleted(true);
    setOpen(false);
  };
  return (
    <>
      {deleted ? (
        <p>Fleet tracking pilot was deleted.</p>
      ) : (
        <button type="button" onClick={() => setOpen(true)}>
          Delete Fleet tracking pilot
        </button>
      )}
      <DeleteConfirm
        open={open}
        onOpenChange={setOpen}
        title="Delete deal"
        name="Fleet tracking pilot"
        consequences="This also deletes 9 activities."
        onConfirm={confirm}
      />
    </>
  );
}

describe('DeleteConfirm focus and errors', () => {
  it('gives focus back to the Delete button when cancelled', async () => {
    render(<RowWithDelete />);
    const opener = screen.getByRole('button', { name: 'Delete Fleet tracking pilot' });
    await userEvent.click(opener);
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
  });

  it('leaves focus alone once the record and its Delete button are gone', async () => {
    render(<RowWithDelete />);
    await userEvent.click(screen.getByRole('button', { name: 'Delete Fleet tracking pilot' }));
    await userEvent.click(screen.getByRole('button', { name: 'Delete deal' }));
    expect(screen.getByText('Fleet tracking pilot was deleted.')).toBeInTheDocument();
    expect(document.body).toHaveFocus();
  });

  it('shows why a delete failed', () => {
    render(
      <DeleteConfirm
        open
        onOpenChange={() => {}}
        title="Delete deal"
        name="Fleet tracking pilot"
        consequences="This also deletes 9 activities."
        error="Can't reach Accountable's server."
        onConfirm={() => {}}
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent("Can't reach Accountable's server.");
  });
});
