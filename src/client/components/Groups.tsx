"use client";

// Account groups on the dashboard: the group chip shown by account names, the filters, and
// GroupedAccountList, which draws a page's account cards with each run of one group's accounts
// inside a labelled box, and lets the owner drag whole groups (by the box's label) or cards.

import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type DragStartEvent,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import {
  rectSortingStrategy,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useMutation } from "@apollo/client/react";
import { GripVertical, Star } from "lucide-react";
import {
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

export function groupBorderVar(color: GroupColorInfo | null | undefined): CSSProperties {
  return color ? ({ "--group-color": color.background } as CSSProperties) : {};
}

/**
 * A 3px strip in the group's color along one edge of an account's name cell (`left` for row
 * headers, `top` for column headers). `extra` keeps a cell's own inset shadow (a divider line).
 */
export function groupStripStyle(
  info: GroupInfo | undefined,
  edge: "left" | "top" = "left",
  extra?: string,
): CSSProperties | undefined {
  if (!info) return extra ? { boxShadow: extra } : undefined;
  const color = info.color?.background ?? "var(--muted)";
  const strip = edge === "left" ? `inset 3px 0 0 ${color}` : `inset 0 3px 0 ${color}`;
  return { boxShadow: extra ? `${strip}, ${extra}` : strip };
}

/** "Ash (Raid Team)" for account dropdowns, or just the name. */
export function nameWithGroup(name: string, info: GroupInfo | undefined): string {
  return info ? `${name} (${info.group.name})` : name;
}

// ---------------------------------------------------------------------------------------------
// Filters

export type GroupFilter = { favoritesOnly: boolean; tag: string };
export const NO_GROUP_FILTER: GroupFilter = { favoritesOnly: false, tag: "" };

export const isGroupFilterOn = (f: GroupFilter) => f.favoritesOnly || f.tag !== "";

/** Whether an account passes the filter (accounts in no group pass only when it's off). */
export function passesGroupFilter(filter: GroupFilter, info: GroupInfo | undefined): boolean {
  if (filter.favoritesOnly && !info?.group.favorite) return false;
  if (filter.tag) {
    const tag = filter.tag.toLowerCase();
    if (!info?.group.tags.some((t) => t.toLowerCase() === tag)) return false;
  }
  return true;
}

/** "Favorites Only" and a tag dropdown. Hidden while the owner has no groups. */
export function GroupFilterBar({
  groups,
  value,
  onChange,
}: {
  groups: readonly Group[];
  value: GroupFilter;
  onChange: (next: GroupFilter) => void;
}) {
  const tags = useMemo(() => {
    const byKey = new Map<string, string>();
    for (const g of groups)
      for (const t of g.tags) if (!byKey.has(t.toLowerCase())) byKey.set(t.toLowerCase(), t);
    return [...byKey.values()].sort((a, b) => a.localeCompare(b, "en", { sensitivity: "base" }));
  }, [groups]);
  if (groups.length === 0) return null;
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
      {tags.length > 0 && (
        <select
          aria-label="Group Tag"
          value={value.tag}
          onChange={(e) => onChange({ ...value, tag: e.target.value })}
          className="border-border bg-field text-foreground rounded-full border px-3 py-1.5 text-sm"
        >
          <option value="">All group tags</option>
          {tags.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      )}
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
const KEYBOARD = { coordinateGetter: sortableKeyboardCoordinates };
const SCREEN_READER_HELP = {
  draggable:
    "To reorder, press Space to pick up the account or group, use the arrow keys to move it, " +
    "then Space again to drop it, or Escape to cancel. Accounts move only within their group.",
};

const UNITS = "units";
const CARD_MIN_REM = 27;
const GAP_PX = 12;

/** How many card columns fit in the list's width (like auto-fill with a 27rem minimum). */
function useColumns(enabled: boolean) {
  const ref = useRef<HTMLUListElement>(null);
  const [columns, setColumns] = useState(1);
  useEffect(() => {
    const node = ref.current;
    if (!enabled || !node) return;
    const measure = () => {
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      const card = CARD_MIN_REM * rem;
      setColumns(Math.max(1, Math.floor((node.clientWidth + GAP_PX) / (card + GAP_PX))));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [enabled]);
  return { ref, columns };
}

/**
 * A page's account cards in the owner's order for `tab`, each run of one group's accounts in a
 * box labelled with the group. Drag a box by its label to move the whole group; drag a card by
 * its header to move it (cards in a box stay in it). `accounts` must already be in order; with
 * `grouped` off (another sort) they're shown in that order with no boxes and no dragging.
 */
export function GroupedAccountList<A extends GroupedAccount>({
  accounts,
  groups,
  tab,
  layout,
  label,
  disabled: dragOff = false,
  grouped = true,
  onProblem,
  renderCard,
}: {
  accounts: readonly A[];
  groups: Map<string, GroupInfo>;
  tab: NoteTab;
  /** "grid": cards side by side (battle type pages); "stack": full-width sections (Trade). */
  layout: "grid" | "stack";
  /** The list's accessible name. */
  label: string;
  /** No dragging (e.g. while a filter hides some accounts). */
  disabled?: boolean;
  /** Boxes around groups; off when the page is sorted another way than its own order. */
  grouped?: boolean;
  onProblem: (message: string | null) => void;
  renderCard: (account: A, sortable: CardSortable) => ReactNode;
}) {
  const [moveAccounts] = useMutation(MoveAccountsMutation);
  // While a move is saving, keep showing the dropped order.
  const [pendingOrder, setPendingOrder] = useState<string[] | null>(null);
  // The container being dragged in: everything outside it is no drop target, so a group can't be
  // dropped inside another box and a card can't leave its box (by mouse or keyboard).
  const [activeContainer, setActiveContainer] = useState<string | null>(null);
  const { ref: listRef, columns } = useColumns(layout === "grid");

  const ordered = useMemo(() => {
    if (!pendingOrder) return accounts;
    const byId = new Map(accounts.map((a) => [a.id, a]));
    const inOrder = pendingOrder.flatMap((id) => byId.get(id) ?? []);
    return [...inOrder, ...accounts.filter((a) => !pendingOrder.includes(a.id))];
  }, [accounts, pendingOrder]);
  // Not grouped: every account is on its own (no boxes), and nothing drags.
  const disabled = dragOff || !grouped;
  const known = useMemo(
    () => (grouped ? new Set(groups.keys()) : new Set<string>()),
    [groups, grouped],
  );
  const runs = useMemo(() => groupRuns(ordered, known), [ordered, known]);

  const sensors = useSensors(
    useSensor(MouseSensor, MOUSE),
    useSensor(TouchSensor, TOUCH),
    useSensor(KeyboardSensor, KEYBOARD),
  );

  const containerOf = (id: UniqueIdentifier): string | null => {
    const key = String(id);
    if (runs.some((r) => r.id === key)) return UNITS;
    const run = runs.find((r) => r.kind === "group" && r.accounts.some((a) => a.id === key));
    return run ? run.id : null;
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

  function onDragEnd({ active, over }: DragEndEvent) {
    setActiveContainer(null);
    if (!over || active.id === over.id) return;
    const container = containerOf(active.id);
    if (!container || containerOf(over.id) !== container) return;

    if (container === UNITS) {
      const ids = runs.map((r) => r.id);
      const from = ids.indexOf(String(active.id));
      const to = ids.indexOf(String(over.id));
      const nextRuns = [...runs];
      nextRuns.splice(to, 0, ...nextRuns.splice(from, 1));
      const moved = runs[from].accounts.map((a) => a.id);
      save(
        nextRuns.flatMap((r) => r.accounts.map((a) => a.id)),
        moved,
      );
      return;
    }
    const run = runs.find((r) => r.id === container)!;
    const ids = run.accounts.map((a) => a.id);
    const from = ids.indexOf(String(active.id));
    const to = ids.indexOf(String(over.id));
    const nextIds = [...ids];
    nextIds.splice(to, 0, ...nextIds.splice(from, 1));
    save(
      runs.flatMap((r) => (r.id === run.id ? nextIds : r.accounts.map((a) => a.id))),
      [String(active.id)],
    );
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
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${nameOf(active.id)}.`,
    onDragOver: ({ active, over }) =>
      over ? `${nameOf(active.id)} moved to ${place(over.id)}.` : undefined,
    onDragEnd: ({ active, over }) =>
      over ? `Dropped ${nameOf(active.id)} at ${place(over.id)}.` : `Dropped ${nameOf(active.id)}.`,
    onDragCancel: ({ active }) => `Moving ${nameOf(active.id)} was cancelled.`,
  };

  const strategy = layout === "grid" ? rectSortingStrategy : verticalListSortingStrategy;
  const listClass = layout === "grid" ? "grid items-start gap-3" : "flex flex-col gap-6";
  const listStyle: CSSProperties | undefined =
    layout === "grid" ? { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` } : undefined;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={({ active }: DragStartEvent) => setActiveContainer(containerOf(active.id))}
      onDragCancel={() => setActiveContainer(null)}
      onDragEnd={onDragEnd}
      accessibility={{ announcements, screenReaderInstructions: SCREEN_READER_HELP }}
    >
      <SortableContext id={UNITS} items={runs.map((r) => r.id)} strategy={strategy}>
        <ul ref={listRef} className={listClass} style={listStyle} aria-label={label}>
          {runs.map((run) =>
            run.kind === "single" ? (
              <SortableCard
                key={run.id}
                account={run.accounts[0]}
                disabled={disabled}
                dropDisabled={activeContainer !== null && activeContainer !== UNITS}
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
                activeContainer={activeContainer}
                renderCard={renderCard}
              />
            ),
          )}
        </ul>
      </SortableContext>
    </DndContext>
  );
}

function SortableCard<A extends GroupedAccount>({
  account,
  disabled,
  dropDisabled,
  renderCard,
}: {
  account: A;
  disabled: boolean;
  dropDisabled: boolean;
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
    disabled: { draggable: disabled, droppable: disabled || dropDisabled },
  });
  return renderCard(account, {
    setNode: setNodeRef,
    style: { transform: CSS.Translate.toString(transform), transition },
    isDragging,
    setHandle: setActivatorNodeRef,
    handleProps: {
      ...attributes,
      ...(disabled ? {} : listeners),
      "aria-label": `Drag ${account.name}`,
    },
  });
}

function GroupBox<A extends GroupedAccount>({
  run,
  info,
  layout,
  columns,
  strategy,
  disabled,
  activeContainer,
  renderCard,
}: {
  run: Extract<AccountRun<A>, { kind: "group" }>;
  info: GroupInfo;
  layout: "grid" | "stack";
  columns: number;
  strategy: typeof rectSortingStrategy;
  disabled: boolean;
  activeContainer: string | null;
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
    id: run.id,
    disabled: {
      draggable: disabled,
      droppable: disabled || (activeContainer !== null && activeContainer !== UNITS),
    },
  });
  const { group, color } = info;
  const span = Math.min(run.accounts.length, columns);
  const cardDropDisabled = activeContainer !== null && activeContainer !== run.id;

  return (
    <li
      ref={setNodeRef}
      aria-label={`${group.name} group`}
      style={{
        transform: CSS.Translate.toString(transform),
        transition,
        gridColumn: layout === "grid" ? `span ${span} / span ${span}` : undefined,
        ...groupBorderVar(color),
      }}
      className={
        "flex flex-col gap-2 rounded-2xl border-2 p-2 " +
        (color ? `${GROUP_BORDER} ` : "border-border ") +
        (isDragging ? "relative z-10 shadow-lg" : "")
      }
    >
      <div
        ref={setActivatorNodeRef}
        {...attributes}
        {...(disabled ? {} : listeners)}
        aria-label={`Drag the ${group.name} group`}
        style={color ? { background: color.background, color: color.text } : undefined}
        className={
          "flex min-h-9 touch-none flex-wrap items-center gap-x-2 gap-y-1 rounded-lg px-2 py-1 " +
          (disabled ? "" : "cursor-grab active:cursor-grabbing ") +
          (color ? "" : "bg-surface text-foreground border-border border")
        }
      >
        {!disabled && <GripVertical size={16} aria-hidden className="shrink-0 opacity-80" />}
        <h2 className="min-w-0 truncate text-sm font-bold">{group.name}</h2>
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
      </div>
      <SortableContext id={run.id} items={run.accounts.map((a) => a.id)} strategy={strategy}>
        <ul
          className={layout === "grid" ? "grid items-start gap-3" : "flex flex-col gap-3"}
          style={
            layout === "grid"
              ? { gridTemplateColumns: `repeat(${span}, minmax(0, 1fr))` }
              : undefined
          }
          aria-label={`${group.name} accounts`}
        >
          {run.accounts.map((account) => (
            <SortableCard
              key={account.id}
              account={account}
              disabled={disabled}
              dropDisabled={cardDropDisabled}
              renderCard={renderCard}
            />
          ))}
        </ul>
      </SortableContext>
    </li>
  );
}
