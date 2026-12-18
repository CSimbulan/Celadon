"use client";

// Tables of accounts drawn like the card pages: each run of one group's accounts is a box (its
// own <tbody>, bordered in the group's color, with a label row that drags the whole group), and
// every account drags by its grip. The dragging itself is `useGroupedDrag` (Groups.tsx), shared
// with the card pages, so tables and cards behave the same.

import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { Modifier } from "@dnd-kit/core";
import { GripVertical } from "lucide-react";
import {
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import type { Team } from "@/lib/teams";
import {
  GROUP_BORDER,
  GROUP_LINES,
  GROUP_TINT,
  groupBorderVar,
  GroupedDragContext,
  GroupLabel,
  NEUTRAL_TINT,
  useGroupedDrag,
  type GroupedDrag,
  type GroupedDragOptions,
  type GroupInfo,
  type GroupRun,
} from "./Groups";
import { TeamEmblem } from "./TeamChip";

type TableAccount = { id: string; name: string; team: Team; groupId: string | null };

/**
 * The Medals and Wishlist tables' account name content width (inside the cell's `px-2 sm:px-3`),
 * the same for every account, so the sticky column doesn't grow or shrink with the longest name on
 * the page (or lose the grip while a search is on). It holds the grip (28px), the team emblem
 * (16px) and two 8px gaps; the name gets the rest (100px on a phone, 132px from `sm` up; a typical
 * 15-character trainer name is about 110px), less 16px for the open notes circle when it has one
 * (NotesName: the name opens the notes), and ends in "…" when it doesn't fit.
 */
export const TABLE_NAME_WIDTH = "w-40 sm:w-48";

/** What a table row needs to be draggable. */
export type RowSortable = {
  /** The row's node, when the row itself moves (inside a group's box); pass as the `<tr>`'s ref. */
  setNode?: (node: HTMLElement | null) => void;
  /** The `<tr>`'s style (sliding, and faded while it's the dragged item's place). */
  style: CSSProperties;
  /** The grip that drags the row (null when dragging is off): put it in the name cell. */
  grip: ReactNode;
  /** An opaque background for sticky cells: the surface, or the group box's tint. */
  cellBg: string;
};

/** Dragging a table's accounts, as `useGroupedDrag` describes (rows stack, one above another). */
export const useTableDrag = <A extends TableAccount>(
  accounts: readonly A[],
  options: Omit<GroupedDragOptions<A>, "accounts" | "layout">,
) => useGroupedDrag({ ...options, accounts, layout: "stack" });

/**
 * Keeps the lifted copy inside the table's scrolling box: it starts at the dragged row's left
 * edge, which is off to the left when the table is scrolled sideways.
 */
const keepInView: Modifier = ({ transform, activeNodeRect, scrollableAncestorRects }) => {
  const box = scrollableAncestorRects[0];
  if (!activeNodeRect || !box) return transform;
  return { ...transform, x: transform.x + Math.max(0, box.left - activeNodeRect.left) };
};
const MODIFIERS = [keepInView];

/** The drag context for a table: wrap the whole `<table>` (dnd-kit adds hidden `<div>`s). */
export function TableDragContext<A extends TableAccount>({
  drag,
  children,
}: {
  drag: GroupedDrag<A>;
  children: ReactNode;
}) {
  return (
    <GroupedDragContext drag={drag} overlay={<DragCopy drag={drag} />} overlayModifiers={MODIFIERS}>
      {children}
    </GroupedDragContext>
  );
}

/**
 * The lifted copy that follows the pointer: the account's name, or the group's label and its
 * accounts' names. (A whole row would be as wide as the table, and its columns wouldn't line up
 * outside it.)
 */
function DragCopy<A extends TableAccount>({ drag }: { drag: GroupedDrag<A> }) {
  const { draggedCard: card, draggedBox: box, groups } = drag;
  if (card) {
    return (
      <div
        aria-hidden
        className="bg-surface border-border flex w-max items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium shadow-lg"
      >
        <GripVertical size={16} className="text-muted" />
        <TeamEmblem team={card.team} outline="white" />
        {card.name}
      </div>
    );
  }
  const info = box && groups.get(box.groupId);
  if (!box || !info) return null;
  const { color, group } = info;
  return (
    <div
      aria-hidden
      style={groupBorderVar(color)}
      className={
        "flex w-max min-w-48 flex-col gap-1 rounded-xl border-2 p-1.5 shadow-lg " +
        (color ? `${GROUP_BORDER} ${GROUP_TINT}` : `border-border ${NEUTRAL_TINT}`)
      }
    >
      <div
        style={color ? { background: color.background, color: color.text } : undefined}
        className={
          "flex items-center gap-2 rounded-lg px-2 py-1 " +
          (color ? "" : "bg-surface text-foreground border-border border")
        }
      >
        <GroupLabel group={group} draggable heading="span" />
      </div>
      <ul className="flex flex-col px-2 pb-1 text-sm font-medium">
        {box.accounts.map((a) => (
          <li key={a.id} className="flex items-center gap-2 py-0.5">
            <TeamEmblem team={a.team} outline="white" />
            {a.name}
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * The table's rows, one `<tbody>` per run: a group's box (label row, then its accounts) or a
 * single account. `colSpan` is the table's column count, for the label row.
 */
export function GroupedRows<A extends TableAccount>({
  drag,
  colSpan,
  renderRow,
}: {
  drag: GroupedDrag<A>;
  colSpan: number;
  renderRow: (account: A, row: RowSortable) => ReactNode;
}) {
  return drag.runs.map((run, i) =>
    run.kind === "single" ? (
      <SingleBody
        key={run.id}
        account={run.accounts[0]}
        disabled={drag.disabled}
        renderRow={renderRow}
      />
    ) : (
      <GroupBody
        key={run.id}
        run={run}
        info={drag.groups.get(run.groupId)!}
        colSpan={colSpan}
        disabled={drag.disabled}
        last={i === drag.runs.length - 1}
        renderRow={renderRow}
      />
    ),
  );
}

const FADED = 0.35;

/**
 * Sticky name cells keep their background off their (collapsed) border, so the row lines and a
 * box's top and bottom edges run unbroken under them instead of being half covered.
 */
const STICKY_BG_CLIP = "bg-clip-padding";

/**
 * A group's box. Its top and bottom are the tbody's own borders; its sides are drawn by the cells
 * (the name cell's left edge, `groupStripStyle`; the last cell's right edge, here; both edges of
 * the label row), because a table's side border stays behind pinned cells when they scroll, shows
 * through the pinned header, and doubles the name cell's own line. A last cell with a line of its
 * own sets it in `--cell-line` (as `RIGHT_COLUMN_DIVIDER` does) so the edge doesn't replace it.
 */
const BOX_RIGHT_EDGE =
  "[&>tr>td:last-child]:shadow-[inset_-2px_0_0_var(--border),var(--cell-line,0_0_#0000)]";
const LABEL_RIGHT_EDGE = "shadow-[inset_-2px_0_0_var(--border)]";
/**
 * The label row's left edge, drawn by the pinned label itself (from 4px inside the cell, `p-1`) so
 * it stays at the table's left side when the table scrolls sideways, like the name cells' edge.
 * A label with its own 1px border reaches 1px further.
 */
const LABEL_LEFT_EDGE =
  "before:pointer-events-none before:absolute before:w-0.5 before:bg-[var(--border)] before:content-['']";
const LABEL_LEFT_EDGE_AT = {
  plain: "before:-inset-y-1 before:-left-1",
  bordered: "before:-inset-y-[5px] before:-left-[5px]",
};

/**
 * Where a box at the bottom of the table sits in the table's scrolling box (its `relative` parent),
 * when the table doesn't scroll sideways, for an outline with rounded bottom corners that follows
 * the box's own rounded corners. Null otherwise (the box keeps its plain bottom border).
 */
function useRoundedBottom(
  body: RefObject<HTMLTableSectionElement | null>,
  enabled: boolean,
): { box: HTMLElement; top: number; height: number } | null {
  const [place, setPlace] = useState<{ box: HTMLElement; top: number; height: number } | null>(
    null,
  );
  useLayoutEffect(() => {
    const tbody = body.current;
    const table = tbody?.closest("table");
    const box = table?.parentElement;
    if (!enabled || !tbody || !table || !box) return;
    const measure = () => {
      if (box.scrollWidth > box.clientWidth) {
        setPlace(null);
        return;
      }
      const outer = box.getBoundingClientRect();
      const inner = tbody.getBoundingClientRect();
      const top = inner.top - outer.top - box.clientTop + box.scrollTop;
      const height = inner.height;
      setPlace((p) =>
        p && p.box === box && p.top === top && p.height === height ? p : { box, top, height },
      );
    };
    // A ResizeObserver reports each element once when it starts watching: the first measure.
    const observer = new ResizeObserver(measure);
    observer.observe(table);
    observer.observe(box);
    return () => observer.disconnect();
  }, [body, enabled]);
  return enabled ? place : null;
}

function Grip({
  name,
  setNode,
  handleProps,
}: {
  name: string;
  setNode: (node: HTMLElement | null) => void;
  handleProps: object;
}) {
  return (
    <button
      type="button"
      ref={setNode}
      {...handleProps}
      aria-label={`Drag ${name}`}
      title="Drag to Reorder"
      className="text-muted hover:text-foreground grid size-7 shrink-0 cursor-grab touch-none place-items-center rounded active:cursor-grabbing"
    >
      <GripVertical size={16} aria-hidden />
    </button>
  );
}

/** An account in no group: its own `<tbody>`, which is what moves. */
function SingleBody<A extends TableAccount>({
  account,
  disabled,
  renderRow,
}: {
  account: A;
  disabled: boolean;
  renderRow: (account: A, row: RowSortable) => ReactNode;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, isDragging } = useSortable({
    id: account.id,
    disabled,
  });
  const grip = disabled ? null : (
    <Grip
      name={account.name}
      setNode={setActivatorNodeRef}
      handleProps={{ ...attributes, ...listeners }}
    />
  );
  return (
    <tbody ref={setNodeRef} style={{ opacity: isDragging ? FADED : undefined }}>
      {renderRow(account, { style: {}, grip, cellBg: `bg-surface ${STICKY_BG_CLIP}` })}
    </tbody>
  );
}

/** A group's box: a `<tbody>` in the group's color, its label row (the handle), its accounts. */
function GroupBody<A extends TableAccount>({
  run,
  info,
  colSpan,
  disabled,
  last,
  renderRow,
}: {
  run: GroupRun<A>;
  info: GroupInfo;
  colSpan: number;
  disabled: boolean;
  /** The table's last row group: rounded bottom corners when the table doesn't scroll sideways. */
  last: boolean;
  renderRow: (account: A, row: RowSortable) => ReactNode;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, isDragging } = useSortable({
    id: run.id,
    disabled,
  });
  const { group, color } = info;
  const tint = color ? GROUP_TINT : NEUTRAL_TINT;
  const lineColor = color ? `${GROUP_BORDER} ${GROUP_LINES}` : "border-border";
  const body = useRef<HTMLTableSectionElement | null>(null);
  const rounded = useRoundedBottom(body, last);
  return (
    <tbody
      ref={(node) => {
        setNodeRef(node);
        body.current = node;
      }}
      aria-label={`${group.name} group`}
      style={{ opacity: isDragging ? FADED : undefined, ...groupBorderVar(color) }}
      // Not positioned (the rounded outline is drawn outside the table, below): Firefox drops the
      // row lines of a positioned tbody.
      className={`${rounded ? "border-t-2" : "border-y-2"} ${lineColor} ${tint} ${BOX_RIGHT_EDGE}`}
    >
      <tr>
        <th
          scope="rowgroup"
          colSpan={colSpan}
          className={`p-1 text-left font-normal ${LABEL_RIGHT_EDGE}`}
        >
          <div
            ref={setActivatorNodeRef}
            {...attributes}
            {...(disabled ? {} : listeners)}
            aria-label={`Drag the ${group.name} group`}
            style={color ? { background: color.background, color: color.text } : undefined}
            className={
              "sticky left-1 flex min-h-8 w-fit max-w-[min(36rem,80vw)] touch-none flex-wrap items-center gap-x-2 gap-y-1 rounded-lg px-2 py-1 " +
              (disabled ? "" : "cursor-grab active:cursor-grabbing ") +
              `${LABEL_LEFT_EDGE} ${color ? LABEL_LEFT_EDGE_AT.plain : LABEL_LEFT_EDGE_AT.bordered} ` +
              (color ? "" : "bg-surface text-foreground border-border border")
            }
          >
            <GroupLabel group={group} draggable={!disabled} heading="span" />
          </div>
        </th>
      </tr>
      <SortableContext
        id={run.id}
        items={run.accounts.map((a) => a.id)}
        strategy={verticalListSortingStrategy}
      >
        {run.accounts.map((account) => (
          <GroupedRow
            key={account.id}
            account={account}
            disabled={disabled}
            cellBg={`${tint} ${STICKY_BG_CLIP}`}
            renderRow={renderRow}
          />
        ))}
      </SortableContext>
      {rounded &&
        createPortal(
          <div
            aria-hidden
            style={{ top: rounded.top, height: rounded.height, ...groupBorderVar(color) }}
            className={`pointer-events-none absolute inset-x-0 z-[1] rounded-b-[11px] border-2 border-t-0 ${lineColor}`}
          />,
          rounded.box,
        )}
    </tbody>
  );
}

/** An account inside a group's box: its row slides among the box's rows. */
function GroupedRow<A extends TableAccount>({
  account,
  disabled,
  cellBg,
  renderRow,
}: {
  account: A;
  disabled: boolean;
  cellBg: string;
  renderRow: (account: A, row: RowSortable) => ReactNode;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: account.id, disabled });
  const grip = disabled ? null : (
    <Grip
      name={account.name}
      setNode={setActivatorNodeRef}
      handleProps={{ ...attributes, ...listeners }}
    />
  );
  return renderRow(account, {
    setNode: setNodeRef,
    style: {
      transform: CSS.Translate.toString(transform),
      transition,
      opacity: isDragging ? FADED : undefined,
    },
    grip,
    cellBg,
  });
}
