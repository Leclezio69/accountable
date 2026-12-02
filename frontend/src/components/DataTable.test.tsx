import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { DataTable, type Column } from './DataTable';

interface Org {
  id: number;
  name: string;
  industry: string | null;
  notes: string;
  value: number;
}

const columns: Column<Org>[] = [
  { id: 'name', header: 'Name', value: (o) => o.name, searchable: true },
  { id: 'industry', header: 'Industry', value: (o) => o.industry, searchable: true },
  { id: 'value', header: 'Open value', value: (o) => o.value, numeric: true },
];

const someOrgs: Org[] = [
  { id: 1, name: 'Kestrel Media', industry: 'Media', notes: 'secret word', value: 300 },
  { id: 2, name: 'brightpath Logistics', industry: 'Logistics', notes: '', value: 100 },
  { id: 3, name: 'Ironbridge Manufacturing', industry: null, notes: '', value: 200 },
];

function renderTable(data: Org[] = someOrgs, extra: Partial<Parameters<typeof DataTable<Org>>[0]> = {}) {
  const handlers = { onAdd: vi.fn(), onEdit: vi.fn(), onDelete: vi.fn() };
  render(
    <DataTable
      data={data}
      columns={columns}
      rowKey={(o) => o.id}
      rowLabel={(o) => o.name}
      noun={{ one: 'organization', many: 'organizations' }}
      {...handlers}
      {...extra}
    />,
  );
  return handlers;
}

const names = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0].textContent);

describe('DataTable', () => {
  it('starts sorted by name, A to Z, whatever the case', () => {
    renderTable();
    expect(names()).toEqual(['brightpath Logistics', 'Ironbridge Manufacturing', 'Kestrel Media']);
    expect(screen.getByRole('columnheader', { name: /Name/ })).toHaveAttribute('aria-sort', 'ascending');
  });

  it('searches part of a word, whatever the case, in the searchable columns only', async () => {
    renderTable();
    const search = screen.getByRole('searchbox', { name: 'Search organizations' });
    await userEvent.type(search, 'LOGIS');
    expect(names()).toEqual(['brightpath Logistics']);

    await userEvent.clear(search);
    await userEvent.type(search, 'edi');
    expect(names()).toEqual(['Kestrel Media']);

    await userEvent.clear(search);
    await userEvent.type(search, 'secret');
    expect(screen.getByText("No matches for 'secret'")).toBeInTheDocument();

    await userEvent.clear(search);
    await userEvent.type(search, '300');
    expect(screen.getByText("No matches for '300'")).toBeInTheDocument();
  });

  it('says when search finds nothing', async () => {
    renderTable();
    await userEvent.type(screen.getByRole('searchbox'), 'xyz');
    expect(screen.getByText("No matches for 'xyz'")).toBeInTheDocument();
  });

  it('offers to add the first record when empty', async () => {
    const { onAdd } = renderTable([]);
    expect(screen.getByText('No organizations yet.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Add the first organization' }));
    expect(onAdd).toHaveBeenCalled();
  });

  it('sorts ascending on the first click, then descending, with aria-sort', async () => {
    renderTable();
    const valueHeader = screen.getByRole('columnheader', { name: /Open value/ });
    expect(valueHeader).toHaveAttribute('aria-sort', 'none');

    await userEvent.click(within(valueHeader).getByRole('button'));
    expect(valueHeader).toHaveAttribute('aria-sort', 'ascending');
    expect(screen.getByRole('columnheader', { name: /Name/ })).toHaveAttribute('aria-sort', 'none');
    expect(names()).toEqual(['brightpath Logistics', 'Ironbridge Manufacturing', 'Kestrel Media']);

    await userEvent.click(within(valueHeader).getByRole('button'));
    expect(valueHeader).toHaveAttribute('aria-sort', 'descending');
    expect(names()).toEqual(['Kestrel Media', 'Ironbridge Manufacturing', 'brightpath Logistics']);

    await userEvent.click(within(valueHeader).getByRole('button'));
    expect(valueHeader).toHaveAttribute('aria-sort', 'ascending');
  });

  it('puts empty values last', async () => {
    renderTable();
    const industry = screen.getByRole('columnheader', { name: /Industry/ });
    await userEvent.click(within(industry).getByRole('button'));
    expect(names()).toEqual(['brightpath Logistics', 'Kestrel Media', 'Ironbridge Manufacturing']);
    await userEvent.click(within(industry).getByRole('button'));
    expect(names()).toEqual(['Kestrel Media', 'brightpath Logistics', 'Ironbridge Manufacturing']);
  });

  it('shows pages of 50 with a count', async () => {
    const many: Org[] = Array.from({ length: 120 }, (_, i) => ({
      id: i + 1,
      name: `Org ${String(i + 1).padStart(3, '0')}`,
      industry: 'Retail',
      notes: '',
      value: i,
    }));
    renderTable(many);
    expect(screen.getAllByRole('row')).toHaveLength(51);
    expect(screen.getByText('1–50 of 120')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Previous page' })).toBeDisabled();

    await userEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(screen.getByText('51–100 of 120')).toBeInTheDocument();
    expect(names()[0]).toBe('Org 051');

    await userEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(screen.getByText('101–120 of 120')).toBeInTheDocument();
    expect(screen.getAllByRole('row')).toHaveLength(21);
    expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled();

    await userEvent.type(screen.getByRole('searchbox'), 'Org 11');
    expect(screen.getByText('1–10 of 10')).toBeInTheDocument();
  });

  it('names each row button after its record', async () => {
    const { onEdit, onDelete } = renderTable();
    await userEvent.click(screen.getByRole('button', { name: 'Edit Kestrel Media' }));
    expect(onEdit).toHaveBeenCalledWith(someOrgs[0]);
    await userEvent.click(screen.getByRole('button', { name: 'Delete Ironbridge Manufacturing' }));
    expect(onDelete).toHaveBeenCalledWith(someOrgs[2]);
  });
});

describe('DataTable paging when its rows change', () => {
  const orgs = (count: number): Org[] =>
    Array.from({ length: count }, (_, i) => ({
      id: i + 1,
      name: `Org ${String(i + 1).padStart(3, '0')}`,
      industry: null,
      notes: '',
      value: i,
    }));

  function renderPaged(data: Org[]) {
    const table = (rows: Org[], filterKey?: string) => (
      <DataTable
        data={rows}
        columns={columns}
        rowKey={(o) => o.id}
        rowLabel={(o) => o.name}
        noun={{ one: 'organization', many: 'organizations' }}
        filterKey={filterKey}
        onAdd={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />
    );
    const { rerender } = render(table(data));
    // The table queues some of its own updates until just after a render, so wait for those too.
    return async (rows: Org[], filterKey?: string) => {
      rerender(table(rows, filterKey));
      await act(async () => {});
    };
  }

  it('stays on its page when the rows are fetched again after a save', async () => {
    const data = orgs(120);
    const update = renderPaged(data);
    await userEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(screen.getByText('51–100 of 120')).toBeInTheDocument();

    await update(data.map((o) => (o.id === 60 ? { ...o, industry: 'Media' } : { ...o })));
    expect(screen.getByText('51–100 of 120')).toBeInTheDocument();
  });

  it('shows the last page when the page it was on no longer has any rows', async () => {
    const data = orgs(120);
    const update = renderPaged(data);
    await userEvent.click(screen.getByRole('button', { name: 'Next page' }));
    await userEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(screen.getByText('101–120 of 120')).toBeInTheDocument();

    await update(data.slice(0, 100));
    expect(screen.getByText('51–100 of 100')).toBeInTheDocument();
  });

  it('goes back to the first page when a filter outside the table changes, as a new search does', async () => {
    const data = orgs(120);
    const update = renderPaged(data);
    await userEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(screen.getByText('51–100 of 120')).toBeInTheDocument();

    await update(data, 'customer');
    expect(screen.getByText('1–50 of 120')).toBeInTheDocument();
  });
});
