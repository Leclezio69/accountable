import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { Toaster } from 'sonner';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { STAGES, usualProbability, type Stage } from '../../lib/stages';
import { holdApi, mockApi, renderWithProviders } from '../../test/render';
import type { Deal } from '../deals/queries';
import { PipelinePage } from './PipelinePage';

function deal(id: number, stage: Stage, position: number, overrides: Partial<Deal> = {}): Deal {
  return {
    id,
    name: `Deal ${id}`,
    organization_id: 1,
    organization_name: 'Brightpath Logistics',
    main_contact_id: null,
    main_contact_name: null,
    stage,
    value: 10_000,
    probability: 10,
    expected_revenue: 1_000,
    close_date: '2026-12-29',
    late: false,
    position,
    furthest_stage: stage,
    ...overrides,
  };
}

// Deal 1 in New, and deals 2, 3 and 4 in Proposal, top to bottom.
const deals = [
  deal(1, 'new', 0),
  deal(2, 'proposal', 0, { probability: 50, expected_revenue: 5_000 }),
  deal(3, 'proposal', 1, { probability: 50, expected_revenue: 5_000 }),
  deal(4, 'proposal', 2, { probability: 50, expected_revenue: 5_000 }),
];

const COLUMN_WIDTH = 180;
const COLUMN_GAP = 20;
const CARD_HEIGHT = 70;
const CARD_GAP = 10;
const FIRST_CARD_TOP = 100;

/**
 * jsdom has no layout, so the columns are laid side by side and each card down its column in list order. A
 * card's own transform moves it, as in a browser, so dnd-kit's measuring sees the cards it has shifted.
 */
function layOutBoard() {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const column = this.closest<HTMLElement>('[data-stage]');
    if (!column) return new DOMRect(0, 0, 0, 0);
    const left = STAGES.indexOf(column.dataset.stage as Stage) * (COLUMN_WIDTH + COLUMN_GAP);
    const card = this.closest<HTMLElement>('[data-deal-id]');
    if (!card) return new DOMRect(left, 0, COLUMN_WIDTH, 1000);
    const index = Array.from(card.parentElement?.children ?? []).indexOf(card);
    const [, x = '0', y = '0'] = /translate3d\((-?[\d.]+)px, (-?[\d.]+)px/.exec(card.style.transform) ?? [];
    const top = FIRST_CARD_TOP + index * (CARD_HEIGHT + CARD_GAP);
    return new DOMRect(left + Number(x), top + Number(y), COLUMN_WIDTH, CARD_HEIGHT);
  });
}

/** A point in a column, `y` pixels from the top of the board. */
const inColumn = (stage: Stage, y: number) => ({
  x: STAGES.indexOf(stage) * (COLUMN_WIDTH + COLUMN_GAP) + COLUMN_WIDTH / 2,
  y,
});
/** A point on the card at `index` in its column: near its top, or in its lower half. */
const onCard = (stage: Stage, index: number, part: 'top' | 'bottom' = 'top') =>
  inColumn(stage, FIRST_CARD_TOP + index * (CARD_HEIGHT + CARD_GAP) + (part === 'top' ? 10 : CARD_HEIGHT - 5));

/** The card on the board, rather than its lifted copy under the pointer. */
const cardOf = (id: number) =>
  screen
    .getAllByRole('listitem')
    .find((item) => within(item).queryByRole('link', { name: new RegExp(`^Deal ${id} `) }))!;

/** Presses on a card, moves the pointer to `to` and, unless `release` is false, lets go there. */
function drag(id: number, to: { x: number; y: number }, { release = true } = {}) {
  const box = cardOf(id).getBoundingClientRect();
  const start = { clientX: box.left + 20, clientY: box.top + 20 };
  fireEvent.pointerDown(cardOf(id), { ...start, isPrimary: true, button: 0 });
  fireEvent.pointerMove(document, { clientX: start.clientX + 8, clientY: start.clientY + 8 });
  fireEvent.pointerMove(document, { clientX: to.x, clientY: to.y });
  if (release) fireEvent.pointerUp(document, { clientX: to.x, clientY: to.y });
}

/** The deal ids in a column, top first. */
const idsIn = (name: string) =>
  within(screen.getByRole('list', { name: `${name} deals` }))
    .queryAllByRole('listitem')
    .map((item) => Number(item.dataset.dealId));

const columnValue = (name: string) =>
  within(screen.getByRole('region', { name })).getByTestId('column-value').textContent;

const byPosition = (a: Deal, b: Deal) => a.position - b.position;

/**
 * Answers the board's requests like the server: a move puts the deal in its new column above `before_id`, or
 * at the bottom, numbers that column again and gives the deal the stage's usual probability. A move that
 * fails changes nothing.
 */
function serve(initial: Deal[], moveStatus = 200) {
  let current = initial;
  const move = (id: number) => (body: unknown) => {
    if (moveStatus !== 200) return { status: moveStatus, body: { message: "The change wasn't saved." } };
    const { stage, before_id } = body as { stage: Stage; before_id: number | null };
    const moved = { ...current.find((d) => d.id === id)!, stage, probability: usualProbability(stage) };
    const column = current.filter((d) => d.stage === stage && d.id !== id).sort(byPosition);
    column.splice(before_id === null ? column.length : column.findIndex((d) => d.id === before_id), 0, moved);
    const others = current.filter((d) => d.stage !== stage && d.id !== id);
    current = [...others, ...column.map((d, position) => ({ ...d, position }))];
    return { status: 200, body: moved };
  };
  return mockApi({
    'GET /api/deals': () => ({ status: 200, body: current }),
    ...Object.fromEntries(initial.map((d) => [`POST /api/deals/${d.id}/move`, move(d.id)])),
  });
}

async function showBoard() {
  // The board is shown on its page, so a move reaches the board's copy of the deals as it does in the app.
  renderWithProviders(
    <>
      <PipelinePage />
      <Toaster />
    </>,
  );
  await screen.findByRole('list', { name: 'New deals' });
}

const movesSent = (calls: ReturnType<typeof mockApi>) =>
  calls.filter((call) => call.method === 'POST').map((call) => ({ path: call.path, body: call.body }));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 1, 9, 0));
  layOutBoard();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('Board', () => {
  it('moves a dragged card to another column, with its totals, before the save is answered', async () => {
    const answer = holdApi(/^\/api\/deals/);
    renderWithProviders(<PipelinePage />);
    await answer('/api/deals', 200, deals);
    await screen.findByRole('list', { name: 'New deals' });
    expect(columnValue('New')).toBe('$10,000');
    expect(screen.getByTestId('board-expected')).toHaveTextContent('$16,000');

    drag(1, inColumn('negotiation', 500));

    expect(idsIn('New')).toEqual([]);
    expect(idsIn('Negotiation')).toEqual([1]);
    await waitFor(() => expect(columnValue('Negotiation')).toBe('$10,000'));
    expect(within(cardOf(1)).getByLabelText('Probability of close 75%')).toBeInTheDocument();
    expect(columnValue('New')).toBe('$0');
    expect(screen.getByTestId('board-expected')).toHaveTextContent('$22,500');

    await answer('/api/deals/1/move', 200, { ...deals[0], stage: 'negotiation', probability: 75 });
    expect(idsIn('Negotiation')).toEqual([1]);
  });

  it('saves a card dropped in another column with the card it went above', async () => {
    const calls = serve(deals);
    await showBoard();

    drag(1, onCard('proposal', 1));

    await waitFor(() => expect(movesSent(calls)).toHaveLength(1));
    expect(movesSent(calls)[0]).toEqual({ path: '/api/deals/1/move', body: { stage: 'proposal', before_id: 3 } });
    expect(idsIn('Proposal')).toEqual([2, 1, 3, 4]);
  });

  it('moves a card down its own column, and keeps the new order once the deals are fetched again', async () => {
    const calls = serve(deals);
    await showBoard();

    drag(2, onCard('proposal', 2, 'bottom'));

    await waitFor(() => expect(movesSent(calls)).toHaveLength(1));
    expect(movesSent(calls)[0]).toEqual({ path: '/api/deals/2/move', body: { stage: 'proposal', before_id: null } });
    expect(idsIn('Proposal')).toEqual([3, 4, 2]);
    await waitFor(() => expect(calls.filter((call) => call.path === '/api/deals')).toHaveLength(2));
    expect(idsIn('Proposal')).toEqual([3, 4, 2]);
  });

  it('moves a card up its own column above the card it was dropped on', async () => {
    const calls = serve(deals);
    await showBoard();

    drag(4, onCard('proposal', 0));

    await waitFor(() => expect(movesSent(calls)).toHaveLength(1));
    expect(movesSent(calls)[0].body).toEqual({ stage: 'proposal', before_id: 2 });
    expect(idsIn('Proposal')).toEqual([4, 2, 3]);
  });

  it("doesn't save a card let go where it started, or let go off the board before it reached another column", async () => {
    const calls = serve(deals);
    await showBoard();

    drag(3, onCard('proposal', 1));
    drag(1, { x: -400, y: 500 });
    expect(idsIn('Proposal')).toEqual([2, 3, 4]);
    expect(idsIn('New')).toEqual([1]);

    // A real move afterwards is the only one sent.
    drag(1, inColumn('qualified', 500));
    await waitFor(() => expect(movesSent(calls)).toHaveLength(1));
    expect(movesSent(calls)[0].path).toBe('/api/deals/1/move');
  });

  it('puts the card back when Escape is pressed during a drag', async () => {
    const calls = serve(deals);
    await showBoard();

    drag(1, inColumn('won', 500), { release: false });
    expect(idsIn('Won')).toEqual([1]);
    fireEvent.keyDown(document, { code: 'Escape', key: 'Escape' });

    await waitFor(() => expect(idsIn('New')).toEqual([1]));
    expect(idsIn('Won')).toEqual([]);
    expect(movesSent(calls)).toEqual([]);
  });

  it("keeps the column a card was last over when it's let go in the gap between columns", async () => {
    const calls = serve(deals);
    await showBoard();

    drag(1, inColumn('qualified', 500), { release: false });
    const gap = { x: 2 * (COLUMN_WIDTH + COLUMN_GAP) - COLUMN_GAP / 2, y: 500 };
    fireEvent.pointerMove(document, { clientX: gap.x, clientY: gap.y });
    fireEvent.pointerUp(document, { clientX: gap.x, clientY: gap.y });

    await waitFor(() => expect(movesSent(calls)).toHaveLength(1));
    expect(movesSent(calls)[0].body).toEqual({ stage: 'qualified', before_id: null });
  });

  it("puts the card back and says so when the move can't be saved", async () => {
    serve(deals, 422);
    await showBoard();

    drag(1, inColumn('won', 500));

    expect(await screen.findByText(/Couldn't move Deal 1, so it's back where it was\./)).toBeInTheDocument();
    await waitFor(() => expect(idsIn('New')).toEqual([1]));
    expect(idsIn('Won')).toEqual([]);
    expect(columnValue('New')).toBe('$10,000');
  });
});
