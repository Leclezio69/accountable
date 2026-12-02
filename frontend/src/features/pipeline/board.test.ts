import { describe, expect, it } from 'vitest';
import type { Stage } from '../../lib/stages';
import type { Deal } from '../deals/queries';
import { beforeIdFor, columnsOf, moveLocally, openTotals, totalsOf } from './board';

const today = '2026-11-29';

let nextId = 1;
function deal(stage: Stage, fields: Partial<Deal> = {}): Deal {
  const id = nextId++;
  return {
    id,
    name: `Deal ${id}`,
    organization_id: 1,
    organization_name: 'Org',
    main_contact_id: null,
    main_contact_name: null,
    stage,
    value: 10_000,
    probability: 50,
    expected_revenue: 5_000,
    close_date: '2026-12-29',
    late: false,
    position: 0,
    furthest_stage: stage,
    ...fields,
  };
}

const ids = (deals: Deal[]) => deals.map((d) => d.id);

describe('totals', () => {
  it('add up a column and the open deals, rounding expected revenue once', () => {
    const deals = [
      deal('new', { value: 1, probability: 50 }),
      deal('new', { value: 1, probability: 50 }),
      deal('proposal', { value: 20_000, probability: 50 }),
      deal('won', { value: 99_000, probability: 100 }),
      deal('lost', { value: 5_000, probability: 0 }),
    ];
    expect(totalsOf(deals.slice(0, 2))).toEqual({ count: 2, value: 2, expected: 1 });
    expect(openTotals(deals)).toEqual({ count: 3, value: 20_002, expected: 10_001 });
  });
});

describe('the 90-day limit for Won and Lost', () => {
  it('shows deals closed up to 90 days ago, and hides older ones', () => {
    const edge = deal('won', { close_date: '2026-08-31' });
    const tooOld = deal('won', { close_date: '2026-08-30' });
    const lostEdge = deal('lost', { close_date: '2026-08-31' });
    const lostOld = deal('lost', { close_date: '2026-08-30' });
    const oldButOpen = deal('negotiation', { close_date: '2025-01-01' });
    const columns = columnsOf([edge, tooOld, lostEdge, lostOld, oldButOpen], today);
    expect(ids(columns.won)).toEqual([edge.id]);
    expect(ids(columns.lost)).toEqual([lostEdge.id]);
    expect(ids(columns.negotiation)).toEqual([oldButOpen.id]);
  });

  it('orders each column by position, then id', () => {
    const a = deal('qualified', { position: 2 });
    const b = deal('qualified', { position: 0 });
    const c = deal('qualified', { position: 2 });
    expect(ids(columnsOf([a, b, c], today).qualified)).toEqual([b.id, a.id, c.id]);
  });
});

describe('a local move', () => {
  it('between columns takes the new stage, its usual probability and a place above the card it was dropped on', () => {
    const top = deal('negotiation', { position: 0 });
    const bottom = deal('negotiation', { position: 1 });
    const moving = deal('qualified', { value: 40_000, probability: 30, close_date: '2026-11-01', late: true });
    const after = moveLocally([top, bottom, moving], moving.id, 'negotiation', bottom.id, today);
    const moved = after.find((d) => d.id === moving.id)!;
    expect(moved).toMatchObject({
      stage: 'negotiation',
      probability: 75,
      expected_revenue: 30_000,
      close_date: '2026-11-01',
      late: true,
    });
    expect(ids(columnsOf(after, today).negotiation)).toEqual([top.id, moving.id, bottom.id]);
    expect(columnsOf(after, today).negotiation.map((d) => d.position)).toEqual([0, 1, 2]);
    expect(openTotals(after).expected).toBe(Math.floor((10_000 * 50 * 2 + 40_000 * 75 + 50) / 100));
  });

  it("into Won or Lost takes today's date, so a deal with an old close date stays in the column", () => {
    const old = deal('proposal', { close_date: '2025-06-01', late: true });
    const won = moveLocally([old], old.id, 'won', null, today)[0];
    expect(won).toMatchObject({ stage: 'won', probability: 100, close_date: today, late: false });
    expect(ids(columnsOf([won], today).won)).toEqual([old.id]);

    const lost = moveLocally([won], won.id, 'lost', null, today)[0];
    expect(lost).toMatchObject({ stage: 'lost', probability: 0, close_date: today, expected_revenue: 0 });
  });

  it('back to an open stage keeps the close date', () => {
    const won = deal('won', { close_date: '2026-11-01', probability: 100 });
    const reopened = moveLocally([won], won.id, 'proposal', null, today)[0];
    expect(reopened).toMatchObject({ stage: 'proposal', probability: 50, close_date: '2026-11-01', late: true });
  });

  it('within a column keeps the stage and probability, and moves up and down', () => {
    const [a, b, c] = [0, 1, 2].map((position) => deal('proposal', { position, probability: 40 }));
    const up = moveLocally([a, b, c], c.id, 'proposal', a.id, today);
    expect(ids(columnsOf(up, today).proposal)).toEqual([c.id, a.id, b.id]);
    expect(up.find((d) => d.id === c.id)!.probability).toBe(40);

    const down = moveLocally(up, c.id, 'proposal', null, today);
    expect(ids(columnsOf(down, today).proposal)).toEqual([a.id, b.id, c.id]);
  });

  it('leaves the deals it was given unchanged', () => {
    const a = deal('new');
    const before = structuredClone(a);
    moveLocally([a], a.id, 'won', null, today);
    expect(a).toEqual(before);
  });
});

describe('before_id for a drop', () => {
  it('is the next card, or null at the bottom', () => {
    expect(beforeIdFor([7, 3, 9], 7)).toBe(3);
    expect(beforeIdFor([7, 3, 9], 3)).toBe(9);
    expect(beforeIdFor([7, 3, 9], 9)).toBeNull();
    expect(beforeIdFor([4], 4)).toBeNull();
  });
});
