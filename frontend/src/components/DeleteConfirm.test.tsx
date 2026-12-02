import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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
        consequences={`This also deletes ${listCounts([[4, 'contact'], [3, 'deal'], [27, 'activity', 'activities']])}.`}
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
    expect(listCounts([[1, 'contact'], [0, 'deal'], [2, 'activity', 'activities']])).toBe('1 contact and 2 activities');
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
