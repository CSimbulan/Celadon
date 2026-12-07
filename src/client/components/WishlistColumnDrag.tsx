"use client";

// Dragging the Wishlist table's columns by their headers (the whole header is the handle). While a column is
// dragged, the whole table re-draws in the order it would drop in (every cell of the column moves
// with its header), and a lifted copy of the header follows the pointer. The rows have their own
// drag (DraggableRows.tsx); this one lives inside the header row, so the two never mix.

import {
  closestCenter,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  type SortingStrategy,
} from "@dnd-kit/sortable";
import {
  createContext,
  useContext,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { columnName, type WishlistColumn } from "../wishlist-columns";

/** The columns in the order shown (as dragged so far), and the handlers that move them. */
export type ColumnDrag = ReturnType<typeof useColumnDrag>;

/**
 * Dragging `columns` (in the order shown). `onDrop` saves a new order (every shown column's id);
 * the dropped order shows until it settles. Off while `disabled`.
 */
export function useColumnDrag(
  columns: readonly WishlistColumn[],
  { disabled, onDrop }: { disabled: boolean; onDrop: (ids: string[]) => Promise<unknown> },
) {
  const [activeId, setActiveId] = useState<string | null>(null);
  // The order while dragging, and the dropped one until the save comes back.
  const [live, setLiveState] = useState<string[] | null>(null);
  const [pending, setPending] = useState<string[] | null>(null);
  // The same order for the drop handler, which may be from an earlier render.
  const liveRef = useRef<string[] | null>(null);
  const setLive = (next: string[] | null) => {
    liveRef.current = next;
    setLiveState(next);
  };

  const order = live ?? pending;
  const byId = new Map(columns.map((c) => [c.id, c]));
  const shown = order
    ? [
        ...order.flatMap((id) => byId.get(id) ?? []),
        ...columns.filter((c) => !order.includes(c.id)),
      ]
    : [...columns];

  const ids = columns.map((c) => c.id);
  const end = () => {
    setActiveId(null);
    setLive(null);
  };

  return {
    columns: shown,
    activeId,
    disabled,
    /**
     * A column's place (from 1) in the order as dragged so far. Read from the ref, as the screen
     * reader text for a move is written right after onDragOver, before the table re-draws.
     */
    placeOf: (id: string) => (liveRef.current ?? shown.map((c) => c.id)).indexOf(id) + 1,
    onDragStart: ({ active }: DragStartEvent) => {
      setActiveId(String(active.id));
      setLive(shown.map((c) => c.id));
    },
    onDragOver: ({ active, over }: DragOverEvent) => {
      const now = liveRef.current;
      if (!over || over.id === active.id || !now) return;
      const from = now.indexOf(String(active.id));
      const to = now.indexOf(String(over.id));
      if (from >= 0 && to >= 0) setLive(arrayMove(now, from, to));
    },
    onDragEnd: () => {
      const dropped = liveRef.current;
      end();
      if (!dropped || dropped.every((id, i) => id === ids[i])) return;
      setPending(dropped);
      void onDrop(dropped).finally(() => setPending(null));
    },
    onDragCancel: end,
  };
}

// Sensor options at module level, so they aren't new objects on every render.
const MOUSE = { activationConstraint: { distance: 4 } };
// On touch a header still scrolls the table when swiped, so a drag starts on a press and hold.
const TOUCH = { activationConstraint: { delay: 250, tolerance: 6 } };
const KEYBOARD = { coordinateGetter: sortableKeyboardCoordinates };
const SCREEN_READER_HELP = {
  draggable:
    "To move this column, press Space or Enter to pick it up, use the left and right arrow keys " +
    "to move it, then Space or Enter again to drop it, or Escape to cancel.",
};

/** The table re-draws in the new order itself, so nothing slides. */
const stayPut: SortingStrategy = () => null;

const DisabledContext = createContext(true);

/**
 * The table's header row (`<tr>`), with its columns draggable: put `ColumnHeader`s in it. Its
 * screen reader text and the lifted copy (`copy`) go to the page's body, outside the table.
 */
export function ColumnHeaderDrag({
  drag,
  copy,
  children,
}: {
  drag: ColumnDrag;
  copy: (column: WishlistColumn) => ReactNode;
  children: ReactNode;
}) {
  const sensors = useSensors(
    useSensor(MouseSensor, MOUSE),
    useSensor(TouchSensor, TOUCH),
    useSensor(KeyboardSensor, KEYBOARD),
  );
  const ids = drag.columns.map((c) => c.id);
  const nameOf = (id: unknown) => {
    const c = drag.columns.find((c) => c.id === String(id));
    return c ? columnName(c) : "column";
  };
  const at = (id: unknown) => drag.placeOf(String(id));
  const active = drag.columns.find((c) => c.id === drag.activeId);
  const body = typeof document === "undefined" ? null : document.body;

  return (
    <DisabledContext.Provider value={drag.disabled}>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={drag.onDragStart}
        onDragOver={drag.onDragOver}
        onDragEnd={drag.onDragEnd}
        onDragCancel={drag.onDragCancel}
        accessibility={{
          container: body ?? undefined,
          screenReaderInstructions: SCREEN_READER_HELP,
          announcements: {
            onDragStart: ({ active }) =>
              `Picked up ${nameOf(active.id)}, column ${at(active.id)} of ${ids.length}.`,
            onDragOver: ({ active }) =>
              `${nameOf(active.id)} moved to column ${at(active.id)} of ${ids.length}.`,
            onDragEnd: ({ active }) =>
              `Dropped ${nameOf(active.id)} at column ${at(active.id)} of ${ids.length}.`,
            onDragCancel: ({ active }) => `Moving ${nameOf(active.id)} was cancelled.`,
          },
        }}
      >
        <SortableContext items={ids} strategy={stayPut}>
          <tr>{children}</tr>
        </SortableContext>
        {body &&
          createPortal(
            <DragOverlay dropAnimation={null}>
              {active ? <div className="cursor-grabbing">{copy(active)}</div> : null}
            </DragOverlay>,
            body,
          )}
      </DndContext>
    </DisabledContext.Provider>
  );
}

/**
 * One column's header cell: the whole of it picks the column up (mouse, a press and hold on
 * touch, or Space / Enter once it has focus).
 */
export function ColumnHeader({
  column,
  children,
  className = "",
  ...cell
}: {
  column: WishlistColumn;
  children: ReactNode;
} & Omit<ComponentProps<"th">, "children">) {
  const disabled = useContext(DisabledContext);
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, isDragging } = useSortable({
    id: column.id,
    disabled,
  });
  const inside = "block px-2 pt-2 pb-2";
  return (
    <th ref={setNodeRef} className={`${className} ${isDragging ? "opacity-40" : ""}`} {...cell}>
      {disabled ? (
        <span className={inside}>{children}</span>
      ) : (
        <span
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          aria-label={`Drag ${columnName(column)}`}
          className={`${inside} hover:bg-highlight cursor-grab rounded-md select-none [-webkit-touch-callout:none] active:cursor-grabbing`}
        >
          {children}
        </span>
      )}
    </th>
  );
}
