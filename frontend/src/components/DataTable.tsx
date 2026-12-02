import {
  columnFilteringFeature,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  filterFn_includesString,
  globalFilteringFeature,
  rowPaginationFeature,
  rowSortingFeature,
  sortFn_basic,
  sortFn_text,
  tableFeatures,
  useTable,
  type ColumnDef,
  type RowData,
} from '@tanstack/react-table';
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  Pencil,
  Plus,
  Search,
  Trash,
} from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { formatCount } from '../lib/format';
import styles from './DataTable.module.css';

export const PAGE_SIZE = 50;

export interface Column<T extends RowData> {
  id: string;
  header: string;
  /** The value search and sorting use. Text columns give strings, number columns give numbers. */
  value: (row: T) => string | number | null | undefined;
  /** What the cell shows, when it's more than the value. */
  cell?: (row: T) => ReactNode;
  searchable?: boolean;
  /** Numbers are right-aligned in JetBrains Mono. */
  numeric?: boolean;
  /** How the value sorts. Numeric columns sort as numbers, others as text, unless this says otherwise. */
  sort?: 'text' | 'number';
}

interface DataTableProps<T extends RowData> {
  data: T[];
  columns: Column<T>[];
  rowKey: (row: T) => number;
  /** The record's name, for button names such as "Edit Brightpath Logistics". */
  rowLabel: (row: T) => string;
  /** Such as "organization" and "organizations". */
  noun: { one: string; many: string };
  onAdd: () => void;
  onEdit: (row: T) => void;
  onDelete: (row: T) => void;
  /** Controls beside the search box, such as the Contacts status filter. */
  toolbar?: ReactNode;
  /** Shown instead of the empty-table message when the table is empty only because of a filter. */
  filteredEmptyMessage?: string;
  /** A filter outside the table, such as the Contacts status. Changing it goes back to the first page, as a new search does. */
  filterKey?: string;
}

const features = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  rowSortingFeature,
  rowPaginationFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  filterFns: { includesString: filterFn_includesString },
  sortFns: { text: sortFn_text, basic: sortFn_basic },
});

/**
 * The one table used for Organizations, Contacts and Deals: search as you type, sortable headings, 50 rows a
 * page, and Edit and Delete on each row (TBL-1, TBL-2, TBL-6). It sorts, searches and pages in memory (RUN-4).
 */
export function DataTable<T extends RowData>({
  data,
  columns,
  rowKey,
  rowLabel,
  noun,
  onAdd,
  onEdit,
  onDelete,
  toolbar,
  filteredEmptyMessage,
  filterKey,
}: DataTableProps<T>) {
  const [search, setSearch] = useState('');
  // The page is kept when the rows are fetched again after a save or delete, so it's held here rather than
  // left to the table, which would go back to the first page whenever its data changes.
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: PAGE_SIZE });
  const [shownFilter, setShownFilter] = useState(filterKey);
  if (filterKey !== shownFilter) {
    setShownFilter(filterKey);
    setPagination((current) => ({ ...current, pageIndex: 0 }));
  }

  const columnDefs = useMemo<ColumnDef<typeof features, T, unknown>[]>(
    () =>
      columns.map((column) => ({
        id: column.id,
        // Empty values sort last whichever way the column is sorted.
        accessorFn: (row: T) => {
          const value = column.value(row);
          return value === null || value === '' ? undefined : value;
        },
        header: column.header,
        sortFn: (column.sort ?? (column.numeric ? 'number' : 'text')) === 'number' ? 'basic' : 'text',
        sortUndefined: 'last',
      })),
    [columns],
  );

  const searchable = useMemo(() => new Set(columns.filter((c) => c.searchable).map((c) => c.id)), [columns]);

  const table = useTable({
    features,
    columns: columnDefs,
    data,
    getRowId: (row) => String(rowKey(row)),
    globalFilterFn: 'includesString',
    getColumnCanGlobalFilter: (column) => searchable.has(column.id),
    sortDescFirst: false,
    enableSortingRemoval: false,
    autoResetPageIndex: false,
    initialState: {
      sorting: [{ id: 'name', desc: false }],
    },
    state: { globalFilter: search, pagination },
    onGlobalFilterChange: (value) => setSearch(typeof value === 'function' ? value(search) : value),
    onPaginationChange: (value) => setPagination(typeof value === 'function' ? value(pagination) : value),
  });

  const byId = useMemo(() => new Map(columns.map((column) => [column.id, column])), [columns]);
  const matching = table.getFilteredRowModel().rows.length;
  // After a delete, the page it was on may have no rows left. Then it shows the last page.
  const lastPage = Math.max(0, Math.ceil(matching / PAGE_SIZE) - 1);
  if (pagination.pageIndex > lastPage) setPagination((current) => ({ ...current, pageIndex: lastPage }));
  const { pageIndex } = table.state.pagination;
  const first = matching === 0 ? 0 : pageIndex * PAGE_SIZE + 1;
  const last = Math.min(matching, (pageIndex + 1) * PAGE_SIZE);
  const query = search.trim();

  return (
    <section className={`panel ${styles.panel}`}>
      <div className={styles.toolbar}>
        <label className={styles.search}>
          <Search size={18} aria-hidden="true" className={styles.searchIcon} />
          <span className="sr-only">Search {noun.many}</span>
          <input
            type="search"
            value={search}
            placeholder={`Search ${noun.many}`}
            onChange={(event) => {
              table.setGlobalFilter(event.target.value);
              table.setPageIndex(0);
            }}
          />
        </label>
        {toolbar}
      </div>

      {data.length === 0 ? (
        <div className={styles.empty}>
          {filteredEmptyMessage ? (
            <p>{filteredEmptyMessage}</p>
          ) : (
            <>
              <p>No {noun.many} yet.</p>
              <button type="button" className="button button-primary" onClick={onAdd}>
                <Plus size={18} aria-hidden="true" />
                Add the first {noun.one}
              </button>
            </>
          )}
        </div>
      ) : (
        <div className={styles.scroller}>
          <table className={styles.table}>
            <thead>
              {table.getHeaderGroups().map((group) => (
                <tr key={group.id}>
                  {group.headers.map((header) => {
                    const column = byId.get(header.column.id)!;
                    const sorted = header.column.getIsSorted();
                    const SortIcon = sorted === 'asc' ? ArrowUp : sorted === 'desc' ? ArrowDown : ChevronsUpDown;
                    return (
                      <th
                        key={header.id}
                        scope="col"
                        aria-sort={sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : 'none'}
                        className={column.numeric ? styles.numeric : undefined}
                      >
                        <button type="button" className={styles.sort} onClick={header.column.getToggleSortingHandler()}>
                          {column.header}
                          <SortIcon
                            size={14}
                            aria-hidden="true"
                            className={sorted ? styles.sortActive : styles.sortIdle}
                          />
                        </button>
                      </th>
                    );
                  })}
                  <th scope="col" className={styles.actionsHead}>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              ))}
            </thead>
            <tbody>
              {table.getRowModel().rows.map((row) => {
                const record = row.original;
                const label = rowLabel(record);
                return (
                  <tr key={row.id}>
                    {columns.map((column) => (
                      <td key={column.id} className={column.numeric ? styles.numeric : undefined}>
                        {column.cell ? column.cell(record) : (column.value(record) ?? '')}
                      </td>
                    ))}
                    <td className={styles.actions}>
                      <button
                        type="button"
                        className="icon-button"
                        aria-label={`Edit ${label}`}
                        onClick={() => onEdit(record)}
                      >
                        <Pencil size={16} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="icon-button danger"
                        aria-label={`Delete ${label}`}
                        onClick={() => onDelete(record)}
                      >
                        <Trash size={16} aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {matching === 0 && <p className={styles.noMatches}>No matches for '{query}'</p>}
        </div>
      )}

      {data.length > 0 && matching > 0 && (
        <div className={styles.pager}>
          <span className="num" aria-live="polite">
            {formatCount(first)}–{formatCount(last)} of {formatCount(matching)}
          </span>
          <div className={styles.pageButtons}>
            <button
              type="button"
              className="icon-button"
              aria-label="Previous page"
              onClick={() => table.previousPage()}
              disabled={!table.getCanPreviousPage()}
            >
              <ChevronLeft size={18} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="icon-button"
              aria-label="Next page"
              onClick={() => table.nextPage()}
              disabled={!table.getCanNextPage()}
            >
              <ChevronRight size={18} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
