import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Toaster } from 'sonner';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockApi, renderWithProviders } from '../../test/render';
import { DeleteContact } from './DeleteContact';

const dana = { id: 7, name: 'Dana Ortiz' };

function setup(routes: Record<string, unknown>) {
  const calls = mockApi(routes);
  const onClose = vi.fn();
  const onDeleted = vi.fn();
  renderWithProviders(
    <>
      <DeleteContact contact={dana} onClose={onClose} onDeleted={onDeleted} />
      <Toaster />
    </>,
  );
  return { calls, onClose, onDeleted };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('DeleteContact', () => {
  it('says what else the delete affects before it can be confirmed', async () => {
    setup({ 'GET /api/contacts/7/impact': { activities: 6, deals: 2 } });
    const dialog = screen.getByRole('alertdialog', { name: 'Delete contact' });
    expect(dialog).toHaveTextContent('Checking what else this affects…');
    expect(screen.getByRole('button', { name: 'Delete contact' })).toBeDisabled();

    await waitFor(() =>
      expect(dialog).toHaveAccessibleDescription(
        'Dana Ortiz will be deleted. This also deletes 6 activities. 2 deals will have no main contact.',
      ),
    );
    expect(screen.getByRole('button', { name: 'Delete contact' })).toBeEnabled();
  });

  it('says when nothing else is deleted', async () => {
    setup({ 'GET /api/contacts/7/impact': { activities: 0, deals: 0 } });
    expect(await screen.findByText('Dana Ortiz will be deleted. Nothing else is deleted.')).toBeInTheDocument();
  });

  it('uses the singular for one activity and one deal', async () => {
    setup({ 'GET /api/contacts/7/impact': { activities: 1, deals: 1 } });
    expect(
      await screen.findByText(
        'Dana Ortiz will be deleted. This also deletes 1 activity. 1 deal will have no main contact.',
      ),
    ).toBeInTheDocument();
  });

  it('deletes the contact once confirmed', async () => {
    const { calls, onClose, onDeleted } = setup({
      'GET /api/contacts/7/impact': { activities: 0, deals: 0 },
      'DELETE /api/contacts/7': () => ({ status: 204 }),
    });
    const confirm = screen.getByRole('button', { name: 'Delete contact' });
    await waitFor(() => expect(confirm).toBeEnabled());
    await userEvent.click(confirm);

    expect(await screen.findByText('Deleted Dana Ortiz')).toBeInTheDocument();
    expect(calls.some((c) => c.method === 'DELETE' && c.path === '/api/contacts/7')).toBe(true);
    expect(onDeleted).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  it('stays open and says why when the delete fails', async () => {
    const { onClose, onDeleted } = setup({
      'GET /api/contacts/7/impact': { activities: 0, deals: 0 },
      'DELETE /api/contacts/7': () => ({ status: 404, body: { message: 'That contact no longer exists.' } }),
    });
    const confirm = screen.getByRole('button', { name: 'Delete contact' });
    await waitFor(() => expect(confirm).toBeEnabled());
    await userEvent.click(confirm);

    expect(await screen.findByRole('alert')).toHaveTextContent('That contact no longer exists.');
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    expect(onDeleted).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("says so when the counts can't be loaded", async () => {
    setup({
      'GET /api/contacts/7/impact': () => ({ status: 500, body: { message: 'The database is busy. Try again.' } }),
    });
    expect(await screen.findByRole('alert')).toHaveTextContent('The database is busy. Try again.');
    expect(screen.getByRole('button', { name: 'Delete contact' })).toBeDisabled();
  });

  it('closes on Cancel', async () => {
    const { calls, onClose } = setup({ 'GET /api/contacts/7/impact': { activities: 0, deals: 0 } });
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalled();
    expect(calls.some((c) => c.method === 'DELETE')).toBe(false);
  });
});
