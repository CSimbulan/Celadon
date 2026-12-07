"use client";

// Tables of accounts drawn like the card pages: each run of one group's accounts is a box (its
// own <tbody>, bordered in the group's color, with a label row that drags the whole group), and
// every account drags by its grip. The dragging itself is `useGroupedDrag` (Groups.tsx), shared
// with the card pages, so tables and cards behave the same.

import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { Modifier } from "@dnd-kit/core";
import { GripVertical } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import type { Team } from "@/lib/teams";
import {
  GROUP_BORDER,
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

/**
 * A group's box drawn over its last rows, with rounded bottom corners, for a box at the bottom of
 * the table: the table's rounded box would cut a plain tbody border's corners off. 11px is the
 * inside radius of `rounded-xl` with its 1px border. Above the sticky name cells (z-[1]).
 */
const LAST_BOX =
  "relative after:pointer-events-none after:absolute after:inset-0 after:z-[2] after:rounded-b-[11px] after:border-2 after:content-['']";
const LAST_BOX_COLOR =
  "after:border-[var(--group-color)] dark:after:border-[color-mix(in_oklab,var(--group-color),white_45%)]";

const FADED = 0.35;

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
      {renderRow(account, { style: {}, grip, cellBg: "bg-surface" })}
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
  /** The table's last row group: its box is drawn with rounded bottom corners. */
  last: boolean;
  renderRow: (account: A, row: RowSortable) => ReactNode;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, isDragging } = useSortable({
    id: run.id,
    disabled,
  });
  const { group, color } = info;
  const tint = color ? GROUP_TINT : NEUTRAL_TINT;
  return (
    <tbody
      ref={setNodeRef}
      aria-label={`${group.name} group`}
      style={{ opacity: isDragging ? FADED : undefined, ...groupBorderVar(color) }}
      className={
        last
          ? `${LAST_BOX} ${color ? LAST_BOX_COLOR : "after:border-border"} ${tint}`
          : `border-2 ${color ? GROUP_BORDER : "border-border"} ${tint}`
      }
    >
      <tr>
        <th scope="rowgroup" colSpan={colSpan} className="p-1 text-left font-normal">
          <div
            ref={setActivatorNodeRef}
            {...attributes}
            {...(disabled ? {} : listeners)}
            aria-label={`Drag the ${group.name} group`}
            style={color ? { background: color.background, color: color.text } : undefined}
            className={
              "sticky left-1 flex min-h-8 w-fit max-w-[min(36rem,80vw)] touch-none flex-wrap items-center gap-x-2 gap-y-1 rounded-lg px-2 py-1 " +
              (disabled ? "" : "cursor-grab active:cursor-grabbing ") +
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
            cellBg={tint}
            renderRow={renderRow}
          />
        ))}
      </SortableContext>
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
