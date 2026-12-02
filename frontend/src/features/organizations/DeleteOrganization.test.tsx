import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Toaster } from 'sonner';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { holdApi, mockApi, renderWithProviders } from '../../test/render';
import { DeleteOrganization } from './DeleteOrganization';

const brightpath = { id: 1, name: 'Brightpath Logistics' };

function setup() {
  const onClose = vi.fn();
  const onDeleted = vi.fn();
  renderWithProviders(
    <>
      <DeleteOrganization organization={brightpath} onClose={onClose} onDeleted={onDeleted} />
      <Toaster />
    </>,
  );
  return { onClose, onDeleted };
}

const confirmButton = () => screen.getByRole('button', { name: 'Delete organization' });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('DeleteOrganization', () => {
  it('says what else will be deleted, and deletes it once confirmed', async () => {
    const calls = mockApi({
      'GET /api/organizations/1/impact': { contacts: 4, deals: 1, activities: 27 },
      'DELETE /api/organizations/1': () => ({ status: 204 }),
    });
    const { onClose, onDeleted } = setup();
    const dialog = screen.getByRole('alertdialog', { name: 'Delete organization' });
    expect(dialog).toHaveTextContent('Checking what else this affects…');
    expect(confirmButton()).toBeDisabled();

    expect(
      await screen.findByText(
        'Brightpath Logistics will be deleted. This also deletes 4 contacts, 1 deal and 27 activities.',
      ),
    ).toBeInTheDocument();
    await userEvent.click(confirmButton());

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(onDeleted).toHaveBeenCalled();
    expect(calls.map((c) => `${c.method} ${c.path}`)).toContain('DELETE /api/organizations/1');
    expect(await screen.findByText('Deleted Brightpath Logistics')).toBeInTheDocument();
  });

  it('says nothing else is deleted when nothing is linked to it', async () => {
    mockApi({ 'GET /api/organizations/1/impact': { contacts: 0, deals: 0, activities: 0 } });
    setup();
    expect(
      await screen.findByText('Brightpath Logistics will be deleted. Nothing else is deleted.'),
    ).toBeInTheDocument();
    expect(confirmButton()).toBeEnabled();
  });

  it("says so when it can't check what else would be deleted", async () => {
    mockApi({
      'GET /api/organizations/1/impact': () => ({ status: 500, body: { message: 'The database is locked.' } }),
    });
    setup();
    expect(await screen.findByRole('alert')).toHaveTextContent('The database is locked.');
    expect(confirmButton()).toBeDisabled();
  });

  it('stays open while deleting, and says why a delete failed', async () => {
    const answer = holdApi(/^\/api\/organizations\/1/);
    const { onClose, onDeleted } = setup();
    await answer('/api/organizations/1/impact', 200, { contacts: 1, deals: 0, activities: 0 });
    await userEvent.click(await screen.findByRole('button', { name: 'Delete organization' }));

    expect(screen.getByRole('button', { name: 'Deleting…' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    await answer('/api/organizations/1', 409, { message: 'It changed while you were looking at it.' });

    expect(await screen.findByRole('alert')).toHaveTextContent('It changed while you were looking at it.');
    expect(screen.getByRole('alertdialog', { name: 'Delete organization' })).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    expect(onDeleted).not.toHaveBeenCalled();
  });

  it('closes on Cancel without deleting', async () => {
    const calls = mockApi({ 'GET /api/organizations/1/impact': { contacts: 0, deals: 0, activities: 0 } });
    const { onClose } = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalled();
    expect(calls.filter((c) => c.method === 'DELETE')).toEqual([]);
  });
});
