"use client";

// Account groups on the dashboard: the group chip shown by account names, the filters, and
// the grouped drag (useGroupedDrag, shared with the tables in DraggableRows.tsx), and
// GroupedAccountList, which draws a page's account cards with each run of one group's accounts
// inside a labelled box, and lets the owner drag whole groups (by the box's label) or cards.

import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MeasuringStrategy,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type Announcements,
  type KeyboardCoordinateGetter,
  type CollisionDetection,
  type DragEndEvent,
  type DragMoveEvent,
  type DragOverEvent,
  type Over,
  type DragStartEvent,
  type DndContextProps,
  type Modifier,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import {
  rectSortingStrategy,
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
  type SortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useMutation } from "@apollo/client/react";
import { GripVertical, Star } from "lucide-react";
import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type ReactNode,
} from "react";
import type { GroupFieldsFragment, NoteTab } from "@/gql/graphql";
import { groupColor, groupRuns, type AccountRun, type GroupColorInfo } from "@/lib/groups";
import type { Team } from "@/lib/teams";
import { MoveAccountsMutation } from "../operations";

export type Group = GroupFieldsFragment;
type GroupedAccount = { id: string; name: string; team: Team; groupId: string | null };

/** A group with its box color (worked out from every account in it, not just one run). */
export type GroupInfo = { group: Group; color: GroupColorInfo | null };

/** groupId → the group and its color. */
export function useGroupInfo(
  groups: readonly Group[] | undefined,
  accounts: readonly { team: Team; groupId: string | null }[] | undefined,
): Map<string, GroupInfo> {
  return useMemo(() => {
    const map = new Map<string, GroupInfo>();
    for (const group of groups ?? []) {
      const members = (accounts ?? []).filter((a) => a.groupId === group.id);
      map.set(group.id, { group, color: groupColor(group, members) });
    }
    return map;
  }, [groups, accounts]);
}

/** The group's name on its color (a plain bordered chip when neutral), starred if a favorite. */
export function GroupChip({ info, className = "" }: { info: GroupInfo; className?: string }) {
  const { group, color } = info;
  return (
    <span
      title={`Group: ${group.name}`}
      className={
        "inline-flex max-w-40 shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] leading-4 font-semibold " +
        (color ? "" : "border-border bg-surface text-foreground border ") +
        className
      }
      style={color ? { background: color.background, color: color.text } : undefined}
    >
      {group.favorite && <FavoriteStar size={11} />}
      <span className="truncate">{group.name}</span>
    </span>
  );
}

export function FavoriteStar({ size = 14 }: { size?: number }) {
  return (
    <Star
      size={size}
      aria-label="Favorite"
      role="img"
      className="fill-gold text-gold shrink-0 [filter:drop-shadow(0_0_1px_rgb(0_0_0/0.6))]"
    />
  );
}

/**
 * A group's colored border: its color in light mode, mixed with white in dark mode, where the
 * deep colors were hard to see against the dark page. Use with `groupBorderVar`.
 */
export const GROUP_BORDER =
  "border-[var(--group-color)] dark:border-[color-mix(in_oklab,var(--group-color),white_45%)]";

/**
 * The background of a group's box and table rows: its pastel in light themes, its deep shade in
 * dark ones (GroupColorInfo.tint), at GROUP_TINT_PERCENT over the page color. Use with
 * `groupBorderVar`.
 */
export const GROUP_TINT =
  "bg-[color-mix(in_oklab,var(--group-tint-light)_100%,var(--background))] dark:bg-[color-mix(in_oklab,var(--group-tint-dark)_100%,var(--background))]";

/**
 * Inside a colored group's box, every line that uses the theme's border color (row and column
 * lines, the pinned name column's edge, text boxes and buttons in the cells) takes the group's
 * color instead, the same color as the box's own border. Use with `groupBorderVar`.
 */
export const GROUP_LINES =
  "[--border:var(--group-color)] dark:[--border:color-mix(in_oklab,var(--group-color),white_45%)]";

/** The background of a box for a group with no color of its own. */
export const NEUTRAL_TINT = "bg-[color-mix(in_oklab,var(--surface)_70%,var(--background))]";

export function groupBorderVar(color: GroupColorInfo | null | undefined): CSSProperties {
  return color
    ? ({
        "--group-color": color.background,
        "--group-tint-light": color.tint.light,
        "--group-tint-dark": color.tint.dark,
      } as CSSProperties)
    : {};
}

/**
 * The group's mark on an account's name cell. `left` (row headers, inside a group's box): the
 * box's own left edge, 2px in its line color (`--border`, see GROUP_LINES), drawn by the cell so it
 * moves with the pinned column (the box's tbody has no side borders: a table border on a pinned
 * cell stays behind when it scrolls, and shows through the pinned header). `top` (column headers,
 * which aren't in a box): a 3px strip in the group's color. `extra` keeps a cell's own inset
 * shadow (a divider line).
 */
export function groupStripStyle(
  info: GroupInfo | undefined,
  edge: "left" | "top" = "left",
  extra?: string,
): CSSProperties | undefined {
  if (!info) return extra ? { boxShadow: extra } : undefined;
  const strip =
    edge === "left"
      ? "inset 2px 0 0 var(--border)"
      : `inset 0 3px 0 ${info.color?.background ?? "var(--muted)"}`;
  return { boxShadow: extra ? `${strip}, ${extra}` : strip };
}

/** "Ash (Raid Team)" for account dropdowns, or just the name. */
export function nameWithGroup(name: string, info: GroupInfo | undefined): string {
  return info ? `${name} (${info.group.name})` : name;
}

// ---------------------------------------------------------------------------------------------
// Filters

/** Favorites Only. (Group tags are found with the search instead.) */
export type GroupFilter = { favoritesOnly: boolean };
export const NO_GROUP_FILTER: GroupFilter = { favoritesOnly: false };

export const isGroupFilterOn = (f: GroupFilter) => f.favoritesOnly;

/**
 * Whether an account passes the filter: Favorites Only keeps starred accounts and accounts in a
 * starred group.
 */
export function passesGroupFilter(
  filter: GroupFilter,
  info: GroupInfo | undefined,
  account: { favorite?: boolean | null },
): boolean {
  return !filter.favoritesOnly || !!account.favorite || !!info?.group.favorite;
}

/** "Favorites Only". Hidden while the owner has no groups or starred accounts. */
export function GroupFilterBar({
  groups,
  accounts,
  value,
  onChange,
}: {
  groups: readonly Group[];
  accounts: readonly { favorite?: boolean | null }[];
  value: GroupFilter;
  onChange: (next: GroupFilter) => void;
}) {
  if (groups.length === 0 && !accounts.some((a) => a.favorite)) return null;
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Group filters">
      <button
        type="button"
        aria-pressed={value.favoritesOnly}
        onClick={() => onChange({ ...value, favoritesOnly: !value.favoritesOnly })}
        className={
          "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors " +
          (value.favoritesOnly
            ? "border-blue-text/40 bg-celadon-blue text-on-blue"
            : "border-border text-foreground hover:bg-highlight")
        }
      >
        <Star size={14} aria-hidden className={value.favoritesOnly ? "fill-current" : ""} />
        Favorites Only
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// GroupedAccountList

/** What a card needs to be draggable: its node, its moving style, and its drag handle. */
export type CardSortable = {
  /** The card's own node (pass as its `ref`). */
  setNode: (node: HTMLElement | null) => void;
  style: CSSProperties;
  isDragging: boolean;
  /** The drag handle's node (the card's header) and its props. */
  setHandle: (node: HTMLElement | null) => void;
  handleProps: HTMLAttributes<HTMLElement>;
};

const MOUSE = { activationConstraint: { distance: 4 } };
// On touch, dragging starts after a short press so swipes still scroll the page.
const TOUCH = { activationConstraint: { delay: 200, tolerance: 6 } };
const SCREEN_READER_HELP = {
  draggable:
    "To reorder, press Space to pick up the account or group, use the arrow keys to move it, " +
    "then Space again to drop it, or Escape to cancel. An account dragged out of its group's " +
    "box keeps its group.",
};

const UNITS = "units";
export type Layout = "grid" | "stack";

/** Group boxes have ids "run:<first account id>"; anything else is an account card. */
export const isCard = (id: UniqueIdentifier) => !String(id).startsWith("run:");

type Point = { x: number; y: number };
type Box = { left: number; top: number; width: number; height: number };

const centre = (r: Box): Point => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
const contains = (r: Box, p: Point) =>
  p.x >= r.left && p.x <= r.left + r.width && p.y >= r.top && p.y <= r.top + r.height;

/** Keyboard drags aim just inside the dragged item's top-left corner (where its handle is). */
const keyboardAim = (r: Box): Point => ({ x: r.left + 16, y: r.top + 16 });

/** Where a mouse or touch drag is aimed: the pointer (a wide box's centre can be far from it). */
function pointerAim(activatorEvent: Event | null, delta: Point): Point | null {
  const start =
    activatorEvent && "clientX" in activatorEvent
      ? (activatorEvent as MouseEvent)
      : activatorEvent && "touches" in activatorEvent
        ? (activatorEvent as TouchEvent).touches[0]
        : undefined;
  return start ? { x: start.clientX + delta.x, y: start.clientY + delta.y } : null;
}

/** Whether `aim` is past the middle of `over` (reading order in a grid). */
function dropsAfter(aim: Point, over: Over, layout: Layout): boolean {
  const o = over.rect;
  if (layout === "stack") return aim.y > o.top + o.height / 2;
  if (aim.y > o.top + o.height) return true;
  if (aim.y < o.top) return false;
  return aim.x > o.left + o.width / 2;
}

/** `ids` with the item at `from` moved to `to`. */
function moved<T>(ids: readonly T[], from: number, to: number): T[] {
  const next = [...ids];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

/** `list` in the order of `order` (ids), anything not in it after. */
function inOrder<T extends { id: string }>(order: readonly string[] | null, list: readonly T[]) {
  if (!order) return list;
  const byId = new Map(list.map((a) => [a.id, a]));
  return [
    ...order.flatMap((id) => byId.get(id) ?? []),
    ...list.filter((a) => !order.includes(a.id)),
  ];
}

/** How far the pointer must move after the order changes before it can change again. */
const MOVE_AGAIN_PX = 16;

/** The gap between cards inside a "grid" layout's group box (`gap-2`). */
const BOX_GAP_PX = 8;
/** A "grid" layout group box's 2px border and 6px padding (`border-2 p-1.5`), each side. */
const BOX_FRAME_PX = 2 * (2 + 6);

/**
 * How many `cardRem`-wide cards fit side by side inside a group box spanning the list's width:
 * a box with more accounts than that wraps them onto more rows.
 */
function useColumns(cardRem: number | undefined) {
  const ref = useRef<HTMLUListElement>(null);
  const [columns, setColumns] = useState(1);
  useEffect(() => {
    const node = ref.current;
    if (!cardRem || !node) return;
    const measure = () => {
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      const card = cardRem * rem;
      const room = node.clientWidth - BOX_FRAME_PX;
      setColumns(Math.max(1, Math.floor((room + BOX_GAP_PX) / (card + BOX_GAP_PX))));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [cardRem]);
  return { ref, columns };
}

/** Re-measure drop targets while dragging: a card leaving its box changes the layout. */
const MEASURING = { droppable: { strategy: MeasuringStrategy.Always } };

/** What `useGroupedDrag` needs: the accounts in the order shown, and where a drop saves. */
export type GroupedDragOptions<A> = {
  accounts: readonly A[];
  groups: Map<string, GroupInfo>;
  tab: NoteTab;
  /** "grid": items side by side (battle type pages); "stack": one above another (Trade, tables). */
  layout: Layout;
  /** No dragging (e.g. while a filter hides some accounts). */
  disabled?: boolean;
  /** Whether `accounts` are in the page's own order (off: sorted another way). */
  ownOrder?: boolean;
  /** Switches the page to its own order, after a drag while sorted another way. */
  onUseOwnOrder?: () => void;
  onProblem: (message: string | null) => void;
};

/** A run that is a group's box. */
export type GroupRun<A> = Extract<AccountRun<A>, { kind: "group" }>;

/** The state of a grouped drag, for `GroupedDragContext` and whatever draws the runs. */
export type GroupedDrag<A> = {
  /** The accounts as shown (live while dragging), split into group boxes and single accounts. */
  runs: AccountRun<A>[];
  /** The accounts in the order shown when nothing is dragged (the dropped order while saving). */
  settled: readonly A[];
  disabled: boolean;
  groups: Map<string, GroupInfo>;
  /** The account or the group box being dragged. */
  draggedCard: A | undefined;
  draggedBox: GroupRun<A> | undefined;
  context: Omit<DndContextProps, "children">;
};

/**
 * Dragging a page's accounts, each run of one group's accounts in a box labelled with the group
 * (`groupRuns`). Drag a box by its label to move the whole group (one item in the list); drag an
 * account by its handle to move it inside its box, or out of the box between other accounts and
 * boxes (it keeps its group and shows in a box of its own there, or joins its group's box when
 * dropped next to it). Top-level moves re-lay the order out live as the pointer moves; accounts
 * inside a box slide. `accounts` must already be in order; with `ownOrder` off (sorted another
 * way) a drop saves the order shown, with the move, as the page's own order and calls
 * `onUseOwnOrder` (no dragging without it). Card lists (`GroupedAccountList`) and tables
 * (`DraggableRows.tsx`) both use this, so they behave the same.
 */
export function useGroupedDrag<A extends GroupedAccount>({
  accounts,
  groups,
  tab,
  layout,
  disabled: dragOff = false,
  ownOrder = true,
  onUseOwnOrder,
  onProblem,
}: GroupedDragOptions<A>): GroupedDrag<A> {
  const [moveAccounts] = useMutation(MoveAccountsMutation);
  // While a move is saving, keep showing the dropped order.
  const [pendingOrder, setPendingOrder] = useState<string[] | null>(null);
  // While dragging: the order with the dragged card or box moved to where it would land.
  const [dragOrder, setDragOrder] = useState<string[] | null>(null);
  // What's being dragged: its id, and the accounts that move (one card, or a box's accounts).
  const [drag, setDrag] = useState<{ id: string; ids: string[] } | null>(null);

  const settled = useMemo(() => inOrder(pendingOrder, accounts), [accounts, pendingOrder]);
  const ordered = useMemo(() => inOrder(dragOrder, settled), [settled, dragOrder]);
  const disabled = dragOff || (!ownOrder && !onUseOwnOrder);
  const known = useMemo(() => new Set(groups.keys()), [groups]);
  const runs = useMemo(() => groupRuns(ordered, known), [ordered, known]);
  // The keyboard sensor keeps the getter it started with: let it read the latest layout.
  const latest = useRef({ runs, drag, ordered, settled, known });
  useEffect(() => {
    latest.current = { runs, drag, ordered, settled, known };
  });
  // Where the dragged item now sits, for screen readers (worked out when the order changes, as
  // the announcement can come before the list has re-rendered).
  const movedTo = useRef<string | null>(null);

  /** Shows the dragged item at its new place in `order`, and notes that place. */
  const reorder = useCallback((order: string[]) => {
    const { settled, known, drag } = latest.current;
    const nextRuns = groupRuns(inOrder(order, settled), known);
    const home = nextRuns.find((r) => r.accounts.some((a) => a.id === drag?.ids[0]));
    const inBox = drag && isCard(drag.id) && home && home.accounts.length > 1;
    const items = inBox ? home.accounts.map((a) => a.id) : nextRuns.map((r) => r.id);
    const at = inBox ? items.indexOf(drag.id) : nextRuns.indexOf(home!);
    movedTo.current = `position ${at + 1} of ${items.length}`;
    setDragOrder(order);
  }, []);
  // Whether the last arrow key moved a card among its box's cards (they slide; the drop puts it
  // there) rather than changing the order itself.
  const keyboardInBox = useRef(false);
  // Where the pointer was when the order last changed. Moving an item re-lays out the list,
  // which can put the pointer on the other side of an item; without waiting for the pointer to
  // move on, the item would flip back and forth for ever.
  const lastMove = useRef<Point | null>(null);

  /**
   * Arrow keys move the dragged item one place in its list. A card in a box steps among the
   * box's cards, and past either end of the box out past the next item; a box, a single card or a
   * card alone in its box steps past the next or previous top-level item (joining that item's
   * box if it's in the same group). The copy that follows the keys sits on the item passed.
   */
  const keyboardCoordinates = useCallback<KeyboardCoordinateGetter>(
    (event, { context: { active, over, collisionRect, droppableRects }, currentCoordinates }) => {
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.code];
      if (!step) return undefined;
      event.preventDefault();
      const { runs, drag, ordered } = latest.current;
      if (!active || !collisionRect || !drag) return undefined;
      const onto = (id: string) => {
        const rect = droppableRects.get(id);
        return rect
          ? {
              x: currentCoordinates.x + rect.left - collisionRect.left,
              y: currentCoordinates.y + rect.top - collisionRect.top,
            }
          : undefined;
      };
      /** The order with the dragged accounts just before or after `anchor` (account ids). */
      const placed = (anchor: string[]) => {
        const rest = ordered.map((a) => a.id).filter((x) => !drag.ids.includes(x));
        const at = step > 0 ? rest.indexOf(anchor[anchor.length - 1]) + 1 : rest.indexOf(anchor[0]);
        rest.splice(at, 0, ...drag.ids);
        return rest;
      };
      const home = runs.find((r) => r.accounts.some((a) => a.id === drag.ids[0]));
      if (!home) return undefined;

      if (isCard(active.id) && home.accounts.length > 1) {
        const cards = home.accounts.map((a) => a.id);
        const from =
          keyboardInBox.current && over && cards.includes(String(over.id))
            ? String(over.id)
            : String(active.id);
        const target = cards[cards.indexOf(from) + step];
        if (target) {
          keyboardInBox.current = true;
          return onto(target);
        }
        // Out of the box: past the next item (right next to its box, a card would just rejoin it).
        const past = runs[runs.indexOf(home) + step];
        if (!past) return undefined;
        keyboardInBox.current = false;
        reorder(placed(past.accounts.map((a) => a.id)));
        return onto(past.id);
      }
      const target = runs[runs.indexOf(home) + step];
      if (!target) return undefined;
      keyboardInBox.current = false;
      reorder(placed(target.accounts.map((a) => a.id)));
      return onto(target.id);
    },
    [reorder],
  );

  const sensors = useSensors(
    useSensor(MouseSensor, MOUSE),
    useSensor(TouchSensor, TOUCH),
    // Instant: when an arrow key's move needs the page to scroll, a smooth scroll is still
    // under way when the drop place is worked out, so the item stayed where it was.
    useSensor(KeyboardSensor, { coordinateGetter: keyboardCoordinates, scrollBehavior: "instant" }),
  );

  const containerOf = (id: UniqueIdentifier): string | null => {
    const key = String(id);
    if (runs.some((r) => r.id === key)) return UNITS;
    const run = runs.find((r) => r.kind === "group" && r.accounts.some((a) => a.id === key));
    return run ? run.id : null;
  };

  /**
   * What the dragged item can land on: a card inside its box, while it's over that box, lands
   * among the box's cards; anything else (a card off its box, a single card, a box) lands
   * before or after one top-level card or box, its own box included (so it can reach the front).
   */
  const collisions: CollisionDetection = (args) => {
    const aim = args.pointerCoordinates ?? keyboardAim(args.collisionRect);
    const box = containerOf(args.active.id);
    let targets: Set<string> = new Set(runs.map((r) => r.id));
    if (box && box !== UNITS) {
      const rect = args.droppableRects.get(box);
      if (rect && contains(rect, aim)) {
        const run = runs.find((run) => run.id === box);
        targets = new Set(run?.accounts.map((a) => a.id));
      }
    }
    // The target under the pointer, else the one whose centre is nearest it.
    let best: { id: UniqueIdentifier; distance: number } | null = null;
    for (const d of args.droppableContainers) {
      const rect = args.droppableRects.get(d.id);
      if (!rect || !targets.has(String(d.id))) continue;
      const c = centre(rect);
      const distance = contains(rect, aim) ? -1 : Math.hypot(c.x - aim.x, c.y - aim.y);
      if (!best || distance < best.distance) best = { id: d.id, distance };
    }
    return best ? [{ id: best.id, data: { value: best.distance } }] : [];
  };

  function save(next: string[], ids: string[]) {
    const start = next.indexOf(ids[0]);
    const end = start + ids.length - 1;
    setPendingOrder(next);
    onProblem(null);
    moveAccounts({
      variables: {
        ids,
        beforeId: next[start - 1] ?? null,
        afterId: next[end + 1] ?? null,
        tab,
      },
    })
      .catch((err: Error) =>
        onProblem(`Couldn't move ${ids.length > 1 ? "the group" : "the account"}: ${err.message}`),
      )
      .finally(() => setPendingOrder(null));
  }

  /** Saves the whole order shown as the page's own order (after a drag in another sort). */
  function saveAll(next: string[]) {
    setPendingOrder(next);
    onProblem(null);
    onUseOwnOrder?.();
    moveAccounts({ variables: { ids: next, beforeId: null, afterId: null, tab } })
      .catch((err: Error) => onProblem(`Couldn't save the order: ${err.message}`))
      .finally(() => setPendingOrder(null));
  }

  function onDragStart({ active }: DragStartEvent) {
    const id = String(active.id);
    const run = runs.find((r) => r.id === id);
    setDrag({ id, ids: run ? run.accounts.map((a) => a.id) : [id] });
    keyboardInBox.current = false;
    lastMove.current = null;
    movedTo.current = null;
  }

  function endDrag() {
    setDrag(null);
    setDragOrder(null);
  }

  /**
   * Over a top-level card or box: move the dragged card or box right before or after it in the
   * order shown, so everything else makes room (cards of different widths and boxes of different
   * sizes don't slide well, so the top level is re-laid out rather than animated).
   */
  function onDragOver(event: DragOverEvent | DragMoveEvent) {
    const { active, over } = event;
    if (!over || !drag || over.id === active.id || containerOf(over.id) !== UNITS) return;
    const target = runs.find((r) => r.id === String(over.id));
    const anchor = target?.accounts.map((a) => a.id).filter((x) => !drag.ids.includes(x)) ?? [];
    if (anchor.length === 0) return;
    const current = ordered.map((a) => a.id);
    const rest = current.filter((x) => !drag.ids.includes(x));
    // The side of `over` the pointer is on.
    const aim = pointerAim(event.activatorEvent, event.delta);
    if (!aim) return; // Keyboard drags change the order as keys are pressed.
    const last = lastMove.current;
    if (last && Math.hypot(aim.x - last.x, aim.y - last.y) < MOVE_AGAIN_PX) return;
    const after = dropsAfter(aim, over, layout);
    const at = after ? rest.indexOf(anchor[anchor.length - 1]) + 1 : rest.indexOf(anchor[0]);
    rest.splice(at, 0, ...drag.ids);
    if (rest.join() === current.join()) return;
    lastMove.current = aim;
    reorder(rest);
  }

  function onDragEnd({ active, over, activatorEvent }: DragEndEvent) {
    if (!drag) return endDrag();
    const keyboard = !pointerAim(activatorEvent, { x: 0, y: 0 });
    const id = String(active.id);
    let next = runs.flatMap((r) => r.accounts.map((a) => a.id));
    // A card moved inside its box: the box's cards slid out of its way; put it there.
    const box = containerOf(id);
    const slid = !keyboard || keyboardInBox.current;
    if (slid && over && over.id !== id && box && box !== UNITS && containerOf(over.id) === box) {
      const run = runs.find((r) => r.id === box)!;
      const inBox = run.accounts.map((a) => a.id);
      const sortedBox = moved(inBox, inBox.indexOf(id), inBox.indexOf(String(over.id)));
      next = runs.flatMap((r) => (r.id === run.id ? sortedBox : r.accounts.map((a) => a.id)));
    }
    const ids = drag.ids;
    endDrag();
    if (next.join() === settled.map((a) => a.id).join()) return;
    if (ownOrder) save(next, ids);
    else saveAll(next);
  }

  // What screen readers hear while reordering, by group and account names.
  const nameOf = (id: UniqueIdentifier) => {
    const run = runs.find((r) => r.id === String(id));
    if (run?.kind === "group") return `the ${groups.get(run.groupId)?.group.name ?? ""} group`;
    return ordered.find((a) => a.id === String(id))?.name ?? "Account";
  };
  const place = (id: UniqueIdentifier) => {
    const container = containerOf(id);
    const items =
      container === UNITS
        ? runs.map((r) => r.id)
        : (runs.find((r) => r.id === container)?.accounts.map((a) => a.id) ?? []);
    return `position ${items.indexOf(String(id)) + 1} of ${items.length}`;
  };
  /** A card sliding among its box's cards is where `over` is; anything else, where it was moved. */
  const placeNow = (active: UniqueIdentifier, over: UniqueIdentifier | undefined) => {
    const box = containerOf(active);
    if (over !== undefined && box && box !== UNITS && containerOf(over) === box) return place(over);
    return movedTo.current ?? (over !== undefined ? place(over) : null);
  };
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${nameOf(active.id)}.`,
    onDragOver: ({ active, over }) => {
      const at = over ? placeNow(active.id, over.id) : null;
      return at ? `${nameOf(active.id)} moved to ${at}.` : undefined;
    },
    onDragEnd: ({ active, over }) => {
      const at = placeNow(active.id, over?.id);
      return at ? `Dropped ${nameOf(active.id)} at ${at}.` : `Dropped ${nameOf(active.id)}.`;
    },
    onDragCancel: ({ active }) => `Moving ${nameOf(active.id)} was cancelled.`,
  };

  const draggedCard = drag && isCard(drag.id) ? ordered.find((a) => a.id === drag.id) : undefined;
  const draggedBox = drag && !isCard(drag.id) ? runs.find((r) => r.id === drag.id) : undefined;

  return {
    runs,
    settled,
    disabled,
    groups,
    draggedCard,
    draggedBox: draggedBox?.kind === "group" ? draggedBox : undefined,
    context: {
      sensors,
      collisionDetection: collisions,
      measuring: MEASURING,
      onDragStart,
      onDragOver,
      // Also while moving over the same item: crossing its middle switches before / after it.
      onDragMove: onDragOver,
      onDragCancel: endDrag,
      onDragEnd,
      accessibility: { announcements, screenReaderInstructions: SCREEN_READER_HELP },
    },
  };
}

/**
 * The drag context for `drag`'s runs: wrap everything that draws them (a whole `<table>`, as
 * dnd-kit adds hidden `<div>`s). `overlay` is the lifted copy that follows the pointer.
 */
export function GroupedDragContext<A>({
  drag,
  overlay,
  overlayModifiers,
  children,
}: {
  drag: GroupedDrag<A>;
  overlay: ReactNode;
  overlayModifiers?: Modifier[];
  children: ReactNode;
}) {
  return (
    <DndContext {...drag.context}>
      <SortableContext id={UNITS} items={drag.runs.map((r) => r.id)} strategy={stayPut}>
        {children}
      </SortableContext>
      {/* The dragged item follows the pointer as this copy; its place shows faded. */}
      <DragOverlay modifiers={overlayModifiers}>{overlay}</DragOverlay>
    </DndContext>
  );
}

/**
 * A page's account cards in the owner's order for `tab`, each run of one group's accounts in a
 * box labelled with the group, dragged as `useGroupedDrag` describes. A card's header is its
 * drag handle. In the "grid" layout cards are a fixed width (`cardRem`, set by the card itself)
 * and wrap; a group's box is as wide as the cards in it, wrapping them once the row is full.
 */
export function GroupedAccountList<A extends GroupedAccount>({
  label,
  renderCard,
  cardRem,
  groupActions,
  ...options
}: GroupedDragOptions<A> & {
  /** The list's accessible name. */
  label: string;
  renderCard: (account: A, sortable: CardSortable) => ReactNode;
  /** "grid" layout: each card's width (it sets that width itself; this only counts columns). */
  cardRem?: number;
  /** Buttons at the right of each group box's label (not on the dragged copy). */
  groupActions?: (info: GroupInfo) => ReactNode;
}) {
  const { layout, groups } = options;
  const drag = useGroupedDrag(options);
  const { runs, disabled, draggedCard, draggedBox } = drag;
  const { ref: listRef, columns } = useColumns(layout === "grid" ? cardRem : undefined);
  const strategy = layout === "grid" ? rectSortingStrategy : verticalListSortingStrategy;
  // Phones fit one card per row: centred, so the spare room is shared on both sides.
  const listClass =
    layout === "grid"
      ? "flex flex-wrap items-start gap-3 max-sm:justify-center"
      : "flex flex-col gap-6";

  const overlay = (
    <>
      {draggedCard && (
        <ul aria-hidden className={layout === "grid" ? "grid" : "flex flex-col"}>
          {renderCard(draggedCard, OVERLAY_SORTABLE)}
        </ul>
      )}
      {draggedBox && (
        <ul aria-hidden className="flex flex-col">
          <GroupBoxFrame
            info={groups.get(draggedBox.groupId)!}
            layout={layout}
            span={Math.min(draggedBox.accounts.length, columns)}
            lifted
          >
            {draggedBox.accounts.map((account) => (
              <Fragment key={account.id}>{renderCard(account, STILL_SORTABLE)}</Fragment>
            ))}
          </GroupBoxFrame>
        </ul>
      )}
    </>
  );

  return (
    <GroupedDragContext drag={drag} overlay={overlay}>
      <ul ref={listRef} className={listClass} aria-label={label}>
        {runs.map((run) =>
          run.kind === "single" ? (
            <SortableCard
              key={run.id}
              account={run.accounts[0]}
              disabled={disabled}
              renderCard={renderCard}
            />
          ) : (
            <GroupBox
              key={run.id}
              run={run}
              info={groups.get(run.groupId)!}
              layout={layout}
              columns={columns}
              strategy={strategy}
              disabled={disabled}
              renderCard={renderCard}
              actions={groupActions?.(groups.get(run.groupId)!)}
            />
          ),
        )}
      </ul>
    </GroupedDragContext>
  );
}

/** No sliding at the top level: the dragged item is moved in the order itself (onDragOver). */
const stayPut: SortingStrategy = () => null;

const noop = () => {};
/** The overlay copy of a dragged card: drawn as lifted, not itself draggable. */
const OVERLAY_SORTABLE: CardSortable = {
  setNode: noop,
  style: {},
  isDragging: true,
  setHandle: noop,
  handleProps: {},
};
/** A card inside a dragged box's overlay copy. */
const STILL_SORTABLE: CardSortable = { ...OVERLAY_SORTABLE, isDragging: false };

function SortableCard<A extends GroupedAccount>({
  account,
  disabled,
  renderCard,
}: {
  account: A;
  disabled: boolean;
  renderCard: (account: A, sortable: CardSortable) => ReactNode;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: account.id,
    disabled,
  });
  return renderCard(account, {
    setNode: setNodeRef,
    // While dragged, the card here is the faded placeholder; the overlay copy is the lifted one.
    style: {
      transform: CSS.Translate.toString(transform),
      transition,
      opacity: isDragging ? 0.35 : undefined,
    },
    isDragging: false,
    setHandle: setActivatorNodeRef,
    // Not draggable: no handle role at all, as an aria-disabled "button" would also disable the
    // links and buttons inside the header for assistive tech (and Playwright).
    handleProps: disabled
      ? {}
      : { ...attributes, ...listeners, "aria-label": `Drag ${account.name}` },
  });
}

function GroupBox<A extends GroupedAccount>({
  run,
  info,
  layout,
  columns,
  strategy,
  disabled,
  renderCard,
  actions,
}: {
  run: Extract<AccountRun<A>, { kind: "group" }>;
  info: GroupInfo;
  layout: Layout;
  columns: number;
  strategy: typeof rectSortingStrategy;
  disabled: boolean;
  renderCard: (account: A, sortable: CardSortable) => ReactNode;
  actions?: ReactNode;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, isDragging } = useSortable({
    id: run.id,
    disabled,
  });
  const span = Math.min(run.accounts.length, columns);
  return (
    <GroupBoxFrame
      info={info}
      layout={layout}
      span={span}
      setNode={setNodeRef}
      setHandle={setActivatorNodeRef}
      handleProps={disabled ? {} : { ...attributes, ...listeners }}
      draggable={!disabled}
      faded={isDragging}
      actions={actions}
    >
      <SortableContext id={run.id} items={run.accounts.map((a) => a.id)} strategy={strategy}>
        {run.accounts.map((account) => (
          <SortableCard
            key={account.id}
            account={account}
            disabled={disabled}
            renderCard={renderCard}
          />
        ))}
      </SortableContext>
    </GroupBoxFrame>
  );
}

/** A group's box: its label (the drag handle) and its cards. Also drawn as a dragged copy. */
function GroupBoxFrame({
  info,
  layout,
  span,
  setNode,
  setHandle,
  handleProps,
  draggable = true,
  faded = false,
  lifted = false,
  actions,
  children,
}: {
  info: GroupInfo;
  layout: Layout;
  span: number;
  setNode?: (node: HTMLElement | null) => void;
  setHandle?: (node: HTMLElement | null) => void;
  handleProps?: HTMLAttributes<HTMLElement>;
  draggable?: boolean;
  /** The box's place while it's dragged. */
  faded?: boolean;
  /** The dragged copy. */
  lifted?: boolean;
  /** Buttons at the label's right; a press on them doesn't start a drag. */
  actions?: ReactNode;
  children: ReactNode;
}) {
  const { group, color } = info;
  return (
    <li
      ref={setNode}
      aria-label={`${group.name} group`}
      style={{
        opacity: faded ? 0.35 : undefined,
        ...groupBorderVar(color),
      }}
      // The "grid" box is as wide as its cards (BOX_FRAME_PX is its border and padding).
      className={
        (layout === "grid" ? "w-min " : "") +
        "flex flex-col gap-2 rounded-2xl border-2 " +
        (layout === "grid" ? "p-1.5 " : "p-2 ") +
        (color ? `${GROUP_BORDER} ${GROUP_TINT} ` : `border-border ${NEUTRAL_TINT} `) +
        (lifted ? "shadow-lg" : "")
      }
    >
      <div
        ref={setHandle}
        {...handleProps}
        aria-label={draggable ? `Drag the ${group.name} group` : undefined}
        style={color ? { background: color.background, color: color.text } : undefined}
        // contain-inline-size: a long name or many tags wrap or cut short instead of widening the box.
        className={
          "flex min-h-9 touch-none flex-wrap items-center gap-x-2 gap-y-1 rounded-lg px-2 py-1 contain-inline-size " +
          (draggable ? "cursor-grab active:cursor-grabbing " : "") +
          (color ? "" : "bg-surface text-foreground border-border border")
        }
      >
        <GroupLabel group={group} draggable={draggable} />
        {actions && (
          <div
            className="ml-auto flex items-center gap-1"
            onPointerDown={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
          >
            {actions}
          </div>
        )}
      </div>
      <ul
        className={layout === "grid" ? "grid items-start gap-2" : "flex flex-col gap-3"}
        style={
          layout === "grid" ? { gridTemplateColumns: `repeat(${span}, max-content)` } : undefined
        }
        aria-label={`${group.name} accounts`}
      >
        {children}
      </ul>
    </li>
  );
}

/** A group box's label: grip, name (a heading), favorite star and tags. */
export function GroupLabel({
  group,
  draggable,
  heading: Heading = "h2",
}: {
  group: Group;
  draggable: boolean;
  /** The name's element: a heading in card lists, plain text inside a table cell. */
  heading?: "h2" | "span";
}) {
  return (
    <>
      {draggable && <GripVertical size={16} aria-hidden className="shrink-0 opacity-80" />}
      <Heading className="min-w-0 truncate text-sm font-bold">{group.name}</Heading>
      {group.favorite && <FavoriteStar />}
      {group.tags.length > 0 && (
        <ul className="flex flex-wrap gap-1" aria-label={`${group.name} tags`}>
          {group.tags.map((t) => (
            <li
              key={t}
              className="rounded-full border border-current/40 px-1.5 text-[11px] leading-4 font-medium"
            >
              {t}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
