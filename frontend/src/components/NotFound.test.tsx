import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it } from 'vitest';
import { NotFound } from './NotFound';

describe('NotFound', () => {
  it('says the record is gone and links back to its list', async () => {
    render(
      <MemoryRouter initialEntries={['/deals/999']}>
        <Routes>
          <Route path="/deals/:id" element={<NotFound kind="deal" backTo="/deals" backLabel="Back to deals" />} />
          <Route path="/deals" element={<h1>All deals</h1>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Not found' })).toBeInTheDocument();
    expect(screen.getByText("That deal doesn't exist. It may have been deleted.")).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Not found' })).getByRole('button')).toHaveAccessibleName(
      'Dark mode',
    );
    await userEvent.click(screen.getByRole('link', { name: 'Back to deals' }));
    expect(screen.getByRole('heading', { level: 1, name: 'All deals' })).toBeInTheDocument();
  });
});
