import {
  closestCenter,
  DndContext,
  DragOverlay,
  getFirstCollision,
  MeasuringStrategy,
  PointerSensor,
  pointerWithin,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type UniqueIdentifier,
} from '@dnd-kit/core';
import { arrayMove } from '@dnd-kit/sortable';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { todayString } from '../../lib/dates';
import { STAGES, type Stage } from '../../lib/stages';
import type { Deal } from '../deals/queries';
import { beforeIdFor, columnsOf, totalsOf } from './board';
import { Column } from './Column';
import { DealCardBody } from './DealCard';
import styles from './Pipeline.module.css';
import { useMoveDeal } from './queries';

type Items = Record<Stage, number[]>;

interface DragState {
  /** Card ids in each column while a card is held, and just after it's dropped. */
  items: Items;
  /** The deals the drag started from. Once the saved move changes them, the board follows them again. */
  source: Deal[];
}

const isStage = (id: UniqueIdentifier): id is Stage => typeof id === 'string' && (STAGES as string[]).includes(id);

function containerOf(id: UniqueIdentifier, items: Items): Stage | undefined {
  if (isStage(id)) return id;
  return STAGES.find((stage) => items[stage].includes(Number(id)));
}

/** Six columns of cards. Dragging moves a deal between and within columns (PIPE-3), following dnd-kit's multiple-containers pattern. */
export function Board({ deals, onAdd }: { deals: Deal[]; onAdd: (stage: Stage) => void }) {
  const today = todayString();
  const move = useMoveDeal();
  const columns = useMemo(() => columnsOf(deals, today), [deals, today]);
  const base = useMemo(
    () => Object.fromEntries(STAGES.map((stage) => [stage, columns[stage].map((d) => d.id)])) as Items,
    [columns],
  );
  const byId = useMemo(() => new Map(deals.map((deal) => [deal.id, deal])), [deals]);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [activeId, setActiveId] = useState<number | null>(null);
  const lastOverId = useRef<UniqueIdentifier | null>(null);
  // Set when a held card has just moved into another column, until the columns have been laid out again.
  const justMovedColumn = useRef(false);
  // While a card is held, the board follows the drag even if fresh deals arrive. After the drop, it holds the
  // dropped order until the deals change, which is when the move reaches the board's copy.
  const items = drag && (activeId !== null || drag.source === deals) ? drag.items : base;

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      justMovedColumn.current = false;
    });
    return () => cancelAnimationFrame(frame);
  }, [items]);

  // A few pixels of movement before a drag starts, so a click still opens the deal (spec 2.5).
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  // The pointer picks the column, then the nearest card in it, so a card can be dropped anywhere in a column.
  // In the gaps between columns it keeps the last target. Guessing there from the card's outline made the card
  // flip between the two neighbouring columns on every render.
  const collisionDetection: CollisionDetection = useCallback(
    (args) => {
      let overId = getFirstCollision(pointerWithin(args), 'id');
      if (overId != null) {
        if (isStage(overId) && items[overId].length > 0) {
          const inColumn = items[overId];
          overId =
            closestCenter({
              ...args,
              droppableContainers: args.droppableContainers.filter(
                (c) => c.id !== overId && inColumn.includes(Number(c.id)),
              ),
            })[0]?.id ?? overId;
        }
        lastOverId.current = overId;
        return [{ id: overId }];
      }
      // Moving into another column shifts the layout for a moment, so stay over the held card meanwhile.
      if (justMovedColumn.current) lastOverId.current = args.active.id;
      return lastOverId.current != null ? [{ id: lastOverId.current }] : [];
    },
    [items],
  );

  const onDragStart = ({ active }: DragStartEvent) => {
    setActiveId(Number(active.id));
    setDrag({ items: base, source: deals });
  };

  // Moving over another column puts the card in it, at the place under the pointer.
  const onDragOver = ({ active, over }: DragOverEvent) => {
    if (!over) return;
    setDrag((current) => {
      if (!current) return current;
      const from = containerOf(active.id, current.items);
      const to = containerOf(over.id, current.items);
      if (!from || !to || from === to) return current;
      const target = current.items[to];
      let index = target.length;
      if (!isStage(over.id)) {
        const overIndex = target.indexOf(Number(over.id));
        const translated = active.rect.current.translated;
        const belowLast =
          overIndex === target.length - 1 && translated && translated.top > over.rect.top + over.rect.height / 2;
        index = overIndex >= 0 ? overIndex + (belowLast ? 1 : 0) : target.length;
      }
      const id = Number(active.id);
      justMovedColumn.current = true;
      return {
        ...current,
        items: {
          ...current.items,
          [from]: current.items[from].filter((item) => item !== id),
          [to]: [...target.slice(0, index), id, ...target.slice(index)],
        },
      };
    });
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    const id = Number(active.id);
    setActiveId(null);
    lastOverId.current = null;
    const deal = byId.get(id);
    const current = drag?.items ?? null;
    const stage = current && containerOf(id, current);
    if (!over || !deal || !current || !stage) {
      setDrag(null);
      return;
    }

    let final = current;
    if (containerOf(over.id, current) === stage) {
      const list = current[stage];
      const from = list.indexOf(id);
      const to = isStage(over.id) ? list.length - 1 : list.indexOf(Number(over.id));
      if (to >= 0 && from !== to) final = { ...current, [stage]: arrayMove(list, from, to) };
    }

    const beforeId = beforeIdFor(final[stage], id);
    if (stage === deal.stage && beforeId === beforeIdFor(base[stage], id)) {
      setDrag(null);
      return;
    }
    // Hold the dropped order until the board's copy of the deals has the move, then follow that.
    setDrag({ items: final, source: deals });
    move.mutate({ deal, stage, beforeId, today });
  };

  const onDragCancel = () => {
    setActiveId(null);
    lastOverId.current = null;
    setDrag(null);
  };

  const active = activeId === null ? undefined : byId.get(activeId);

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={onDragCancel}
    >
      <div className={styles.board}>
        {STAGES.map((stage) => (
          <Column
            key={stage}
            stage={stage}
            ids={items[stage]}
            deals={items[stage].map((id) => byId.get(id)).filter((deal): deal is Deal => deal !== undefined)}
            totals={totalsOf(columns[stage])}
            onAdd={() => onAdd(stage)}
          />
        ))}
      </div>
      <DragOverlay>
        {active ? (
          <div className={`${styles.card} ${styles.lifted}`} data-lifted-card>
            <DealCardBody deal={active} />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
