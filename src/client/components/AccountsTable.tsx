"use client";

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
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Menu, MenuButton, MenuItem, MenuItems } from "@headlessui/react";
import { useMutation } from "@apollo/client/react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  EllipsisVertical,
  GripVertical,
  StickyNote,
} from "lucide-react";
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import type { AccountFieldsFragment, NoteFieldsFragment } from "@/gql/graphql";
import {
  DEFAULT_SORT,
  DESCENDING_FIRST,
  parseSort,
  serializeSort,
  sortAccounts,
  type AccountSort,
  type AccountSortKey,
} from "@/lib/account-sort";
import {
  accountPatchSchema,
  fieldError,
  formatFriendCode,
  NAME_MAX,
  type AccountPatch,
} from "@/lib/accounts";
import { TEAM_INFO, TEAMS, type Team } from "@/lib/teams";
import { DeleteAccountMutation, MoveAccountMutation, UpdateAccountMutation } from "../operations";
import { ConfirmDelete } from "./Dialog";
import { EditableCell } from "./EditableCell";
import { GroupSelect, NewGroupDialog } from "./GroupDialogs";
import { groupStripStyle, type Group, type GroupInfo } from "./Groups";
import { TeamEmblem } from "./TeamChip";
import { Alert } from "./ui";

export type DashboardAccount = AccountFieldsFragment & {
  notes: NoteFieldsFragment[];
  position: string;
};

const SORT_STORAGE_KEY = "celadon.accountSort";

// Sensor options at module level, so they aren't new objects on every render.
const MOUSE = { activationConstraint: { distance: 4 } };
// On touch, dragging starts after a short press so swipes still scroll the page.
const TOUCH = { activationConstraint: { delay: 200, tolerance: 6 } };
const KEYBOARD = { coordinateGetter: sortableKeyboardCoordinates };
const SCREEN_READER_HELP = {
  draggable:
    "To reorder, press Space to pick up the account, use the up and down arrow keys to move it, " +
    "then Space again to drop it, or Escape to cancel.",
};

/** The sort chosen on this device (kept in localStorage, which can be unavailable). */
function useSavedSort(): [AccountSort, (sort: AccountSort) => void] {
  const [sort, setSort] = useState<AccountSort>(DEFAULT_SORT);
  useEffect(() => {
    try {
      // Read after mounting, so the server render and the first browser render match.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSort(parseSort(localStorage.getItem(SORT_STORAGE_KEY)));
    } catch {
      // Private window or blocked storage: keep the default.
    }
  }, []);
  const save = (next: AccountSort) => {
    setSort(next);
    try {
      localStorage.setItem(SORT_STORAGE_KEY, serializeSort(next));
    } catch {
      // Not saved; it still applies until the page is reloaded.
    }
  };
  return [sort, save];
}

type Column = {
  key: string;
  label: string;
  sortKey?: AccountSortKey;
  numeric?: boolean;
  className?: string;
};

const COLUMNS: Column[] = [
  { key: "name", label: "Name", sortKey: "name", className: "min-w-36" },
  { key: "team", label: "Team", sortKey: "team", className: "w-32" },
  { key: "group", label: "Group", sortKey: "group", className: "min-w-36" },
  { key: "level", label: "Level", sortKey: "level", numeric: true, className: "w-20" },
  { key: "friendCode", label: "Friend Code", className: "min-w-44" },
  { key: "referralCode", label: "Referral Code", className: "min-w-32" },
  {
    key: "raidPasses",
    label: "Raid Passes",
    sortKey: "raidPasses",
    numeric: true,
    className: "w-24",
  },
  {
    key: "remoteRaidPasses",
    label: "Remote Raid Passes",
    sortKey: "remoteRaidPasses",
    numeric: true,
    className: "w-28",
  },
  {
    key: "maxParticles",
    label: "Max Particles",
    sortKey: "maxParticles",
    numeric: true,
    className: "w-28",
  },
];

/**
 * The General tab's table of accounts. Every cell edits in place, like a spreadsheet. Column
 * headers sort; in Your Order, rows drag by their grip to reorder.
 */
export function AccountsTable({
  meId,
  accounts,
  groups,
  groupInfo,
  onOpenNotes,
}: {
  meId: string;
  accounts: DashboardAccount[];
  groups: readonly Group[];
  groupInfo: Map<string, GroupInfo>;
  onOpenNotes: (account: DashboardAccount) => void;
}) {
  const [sort, setSort] = useSavedSort();
  const [update] = useMutation(UpdateAccountMutation);
  const [move] = useMutation(MoveAccountMutation);
  const [remove, { loading: deleting }] = useMutation(DeleteAccountMutation);
  const [problem, setProblem] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<DashboardAccount | null>(null);
  const [newGroupFor, setNewGroupFor] = useState<DashboardAccount | null>(null);
  // While a move is saving, keep showing the dropped order.
  const [pendingOrder, setPendingOrder] = useState<string[] | null>(null);

  const custom = sort.key === "custom";
  const rows = useMemo(() => {
    if (!custom) {
      return sortAccounts(accounts, sort, (a) =>
        a.groupId ? (groupInfo.get(a.groupId)?.group.name ?? null) : null,
      );
    }
    if (!pendingOrder) return accounts;
    const byId = new Map(accounts.map((a) => [a.id, a]));
    const ordered = pendingOrder.flatMap((id) => byId.get(id) ?? []);
    // Accounts added meanwhile go at the end.
    return [...ordered, ...accounts.filter((a) => !pendingOrder.includes(a.id))];
  }, [accounts, sort, custom, pendingOrder, groupInfo]);

  const sensors = useSensors(
    useSensor(MouseSensor, MOUSE),
    useSensor(TouchSensor, TOUCH),
    useSensor(KeyboardSensor, KEYBOARD),
  );

  function save(account: DashboardAccount, patch: AccountPatch) {
    setProblem(null);
    const clean = accountPatchSchema.parse(patch);
    update({
      variables: { id: account.id, input: clean },
      optimisticResponse: {
        updateAccount: { ...stripNotes(account), ...clean, __typename: "GoAccount" },
      },
    }).catch((err: Error) => setProblem(`Couldn't save ${account.name}: ${err.message}`));
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const ids = rows.map((r) => r.id);
    const from = ids.indexOf(String(active.id));
    const to = ids.indexOf(String(over.id));
    const next = [...ids];
    next.splice(to, 0, ...next.splice(from, 1));
    const index = next.indexOf(String(active.id));
    setPendingOrder(next);
    setProblem(null);
    const byId = new Map(accounts.map((a) => [a.id, a]));
    move({
      variables: {
        id: String(active.id),
        beforeId: next[index - 1] ?? null,
        afterId: next[index + 1] ?? null,
        tab: "GENERAL",
      },
      optimisticResponse: {
        moveAccount: {
          __typename: "User",
          id: meId,
          accounts: next.map((id) => ({ ...stripNotes(byId.get(id)!), __typename: "GoAccount" })),
        },
      },
    })
      .catch((err: Error) => setProblem(`Couldn't move the account: ${err.message}`))
      .finally(() => setPendingOrder(null));
  }

  // What screen readers hear while reordering, by account name and position.
  const nameOf = (id: string | number) => rows.find((r) => r.id === id)?.name ?? "Account";
  const place = (id: string | number) =>
    `position ${rows.findIndex((r) => r.id === id) + 1} of ${rows.length}`;
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${nameOf(active.id)}.`,
    onDragOver: ({ active, over }) =>
      over ? `${nameOf(active.id)} moved to ${place(over.id)}.` : undefined,
    onDragEnd: ({ active, over }) =>
      over ? `Dropped ${nameOf(active.id)} at ${place(over.id)}.` : `Dropped ${nameOf(active.id)}.`,
    onDragCancel: ({ active }) => `Moving ${nameOf(active.id)} was cancelled.`,
  };

  function headerClick(key: AccountSortKey) {
    if (sort.key === key) setSort({ key, dir: sort.dir === "asc" ? "desc" : "asc" });
    else setSort({ key, dir: DESCENDING_FIRST.includes(key) ? "desc" : "asc" });
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <button
          type="button"
          onClick={() => setSort(DEFAULT_SORT)}
          aria-pressed={custom}
          className={
            "rounded-full border px-3 py-1 font-medium " +
            (custom
              ? "border-brand bg-brand text-on-brand"
              : "border-border text-muted hover:text-foreground")
          }
        >
          Your Order
        </button>
        <span className="text-muted">
          {custom
            ? "Drag a row by its grip to reorder. Click a column heading to sort."
            : "Sorted by a column. Choose Your Order to drag rows."}
        </span>
      </div>

      {problem && <Alert tone="error">{problem}</Alert>}

      <div className="border-border bg-surface overflow-x-auto rounded-xl border">
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={onDragEnd}
          accessibility={{ announcements, screenReaderInstructions: SCREEN_READER_HELP }}
        >
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-border text-muted border-b text-left text-xs">
                {custom && <th className="w-8" aria-label="Reorder" />}
                {COLUMNS.map((col, i) => (
                  <th
                    key={col.key}
                    scope="col"
                    aria-sort={
                      col.sortKey && sort.key === col.sortKey
                        ? sort.dir === "asc"
                          ? "ascending"
                          : "descending"
                        : undefined
                    }
                    className={
                      `px-3 py-2 font-semibold whitespace-nowrap ${col.className ?? ""} ` +
                      (col.numeric ? "text-right " : "") +
                      (i === 0 ? "bg-surface sticky left-0 z-[1]" : "")
                    }
                  >
                    {col.sortKey ? (
                      <SortButton
                        label={col.label}
                        active={sort.key === col.sortKey}
                        dir={sort.dir}
                        onClick={() => headerClick(col.sortKey!)}
                      />
                    ) : (
                      col.label
                    )}
                  </th>
                ))}
                <th scope="col" className="px-3 py-2 font-semibold">
                  Notes
                </th>
                <th className="w-10" aria-label="Actions" />
              </tr>
            </thead>
            <SortableContext items={rows.map((r) => r.id)} strategy={verticalListSortingStrategy}>
              <tbody>
                {rows.map((account) => (
                  <AccountRow
                    key={account.id}
                    account={account}
                    draggable={custom}
                    groups={groups}
                    groupInfo={account.groupId ? groupInfo.get(account.groupId) : undefined}
                    onNewGroup={() => setNewGroupFor(account)}
                    onProblem={setProblem}
                    onSave={(patch) => save(account, patch)}
                    onOpenNotes={() => onOpenNotes(account)}
                    onDelete={() => setToDelete(account)}
                  />
                ))}
              </tbody>
            </SortableContext>
          </table>
        </DndContext>
      </div>

      <ConfirmDelete
        open={!!toDelete}
        title={`Delete ${toDelete?.name ?? "Account"}?`}
        busy={deleting}
        onCancel={() => setToDelete(null)}
        onDelete={() => {
          const account = toDelete!;
          remove({ variables: { id: account.id } })
            .then(() => setToDelete(null))
            .catch((err: Error) => {
              setToDelete(null);
              setProblem(`Couldn't delete ${account.name}: ${err.message}`);
            });
        }}
      >
        This deletes the account and all its notes and tracker entries. It can&apos;t be undone.
      </ConfirmDelete>
      <NewGroupDialog
        open={!!newGroupFor}
        account={newGroupFor}
        onClose={() => setNewGroupFor(null)}
      />
    </div>
  );
}

/** The account without its notes, as the mutations return it. */
function stripNotes(account: DashboardAccount): Omit<DashboardAccount, "notes"> {
  const copy: Partial<DashboardAccount> = { ...account };
  delete copy.notes;
  return copy as Omit<DashboardAccount, "notes">;
}

function SortButton({
  label,
  active,
  dir,
  onClick,
}: {
  label: string;
  active: boolean;
  dir: "asc" | "desc";
  onClick: () => void;
}) {
  const Icon = dir === "asc" ? ArrowUp : ArrowDown;
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        "inline-flex items-center gap-1 hover:underline " + (active ? "text-foreground" : "")
      }
    >
      {label}
      {active && <Icon size={12} aria-hidden />}
    </button>
  );
}

function AccountRow({
  account,
  draggable,
  groups,
  groupInfo,
  onNewGroup,
  onProblem,
  onSave,
  onOpenNotes,
  onDelete,
}: {
  account: DashboardAccount;
  draggable: boolean;
  groups: readonly Group[];
  groupInfo: GroupInfo | undefined;
  onNewGroup: () => void;
  onProblem: (message: string | null) => void;
  onSave: (patch: AccountPatch) => void;
  onOpenNotes: () => void;
  onDelete: () => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: account.id, disabled: !draggable });
  const name = account.name;
  const openNotes = account.notes.filter((n) => n.tab === "GENERAL" && !n.done).length;

  const text = (key: "name" | "friendCode" | "referralCode") => (raw: string) =>
    fieldError(key, raw);
  const number =
    (key: "level" | "raidPasses" | "remoteRaidPasses" | "maxParticles") => (raw: string) =>
      fieldError(key, raw.trim() === "" ? NaN : Number(raw.replace(/,/g, "")));
  const toNumber = (raw: string) => Number(raw.replace(/,/g, ""));

  const cell = (children: ReactNode, extra = "", style?: CSSProperties) => (
    <td className={`px-3 py-1.5 align-middle ${extra}`} style={style}>
      {children}
    </td>
  );

  return (
    <tr
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={
        "border-border border-b last:border-b-0 " +
        (isDragging ? "bg-surface relative z-10 shadow-lg" : "")
      }
    >
      {draggable && (
        <td className="pl-2">
          <button
            type="button"
            ref={setActivatorNodeRef}
            {...attributes}
            {...listeners}
            aria-label={`Drag ${name}`}
            className="text-muted hover:text-foreground grid size-7 cursor-grab touch-none place-items-center rounded active:cursor-grabbing"
          >
            <GripVertical size={16} aria-hidden />
          </button>
        </td>
      )}
      {cell(
        <EditableCell
          label={`Name for ${name}`}
          value={account.name}
          validate={text("name")}
          onSave={(v) => onSave({ name: v })}
          maxLength={NAME_MAX}
          display={<span className="font-medium">{account.name}</span>}
        />,
        "bg-surface sticky left-0 z-[1]",
        groupStripStyle(groupInfo),
      )}
      {cell(<TeamSelect name={name} team={account.team} onChange={(team) => onSave({ team })} />)}
      {cell(
        <GroupSelect
          accountId={account.id}
          accountName={name}
          groupId={account.groupId}
          groups={groups}
          info={groupInfo}
          onNewGroup={onNewGroup}
          onProblem={onProblem}
        />,
      )}
      {cell(
        <EditableCell
          label={`Level for ${name}`}
          value={String(account.level)}
          validate={number("level")}
          onSave={(v) => onSave({ level: toNumber(v) })}
          numeric
        />,
      )}
      {cell(
        <div className="flex items-center gap-1">
          <div className="min-w-0 flex-1">
            <EditableCell
              label={`Friend code for ${name}`}
              value={formatFriendCode(account.friendCode)}
              validate={text("friendCode")}
              onSave={(v) => onSave({ friendCode: v })}
              placeholder="Add code"
              display={
                account.friendCode ? (
                  <span className="font-mono">{formatFriendCode(account.friendCode)}</span>
                ) : undefined
              }
            />
          </div>
          {account.friendCode && (
            <CopyButton text={account.friendCode} what={`${name}'s friend code`} />
          )}
        </div>,
      )}
      {cell(
        <EditableCell
          label={`Referral code for ${name}`}
          value={account.referralCode}
          validate={text("referralCode")}
          onSave={(v) => onSave({ referralCode: v })}
          placeholder="Add code"
          display={
            account.referralCode ? (
              <span className="font-mono">{account.referralCode}</span>
            ) : undefined
          }
        />,
      )}
      {(["raidPasses", "remoteRaidPasses", "maxParticles"] as const).map((key) => (
        <td key={key} className="px-3 py-1.5 align-middle">
          <EditableCell
            label={`${COLUMNS.find((c) => c.key === key)!.label} for ${name}`}
            value={String(account[key])}
            display={account[key].toLocaleString()}
            validate={number(key)}
            onSave={(v) => onSave({ [key]: toNumber(v) })}
            numeric
          />
        </td>
      ))}
      {cell(
        <button
          type="button"
          onClick={onOpenNotes}
          aria-label={`Notes for ${name}${openNotes ? ` (${openNotes} open)` : ""}`}
          className="text-muted hover:text-foreground inline-flex items-center gap-1 rounded-md px-1.5 py-1"
        >
          <StickyNote size={16} aria-hidden />
          {openNotes > 0 && (
            <span className="text-foreground text-xs font-semibold">{openNotes}</span>
          )}
        </button>,
      )}
      <td className="pr-2">
        <Menu>
          <MenuButton
            aria-label={`More for ${name}`}
            className="text-muted hover:text-foreground grid size-8 place-items-center rounded-md"
          >
            <EllipsisVertical size={16} aria-hidden />
          </MenuButton>
          <MenuItems
            anchor="bottom end"
            className="border-border bg-surface z-20 mt-1 w-44 rounded-xl border p-1 text-sm shadow-lg outline-none"
          >
            <MenuItem>
              <button
                type="button"
                onClick={onOpenNotes}
                className="flex w-full rounded-md px-3 py-2 data-focus:bg-highlight"
              >
                Notes
              </button>
            </MenuItem>
            <MenuItem>
              <button
                type="button"
                onClick={onDelete}
                className="flex w-full rounded-md px-3 py-2 text-danger-text data-focus:bg-red-100 dark:data-focus:bg-red-950"
              >
                Delete Account
              </button>
            </MenuItem>
          </MenuItems>
        </Menu>
      </td>
    </tr>
  );
}

function TeamSelect({
  name,
  team,
  onChange,
}: {
  name: string;
  team: Team;
  onChange: (team: Team) => void;
}) {
  const info = TEAM_INFO[team];
  return (
    <span className="inline-flex items-center gap-1.5">
      <TeamEmblem team={team} size={18} />
      <select
        aria-label={`Team for ${name}`}
        value={team}
        onChange={(e) => onChange(e.target.value as Team)}
        className="white-options team-chip-select focus-visible:outline-brand-text cursor-pointer rounded-full border-0 py-0.5 pr-6 pl-2 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2"
        style={{ background: info.background, color: info.text }}
      >
        {TEAMS.map((t) => (
          <option key={t} value={t}>
            {TEAM_INFO[t].label}
          </option>
        ))}
      </select>
    </span>
  );
}

function CopyButton({ text, what }: { text: string; what: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      aria-label={copied ? "Copied" : `Copy ${what}`}
      title={copied ? "Copied" : "Copy"}
      onClick={() => {
        navigator.clipboard
          ?.writeText(text)
          .then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          })
          .catch(() => {});
      }}
      className="text-muted hover:text-foreground grid size-7 shrink-0 place-items-center rounded-md"
    >
      {copied ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />}
    </button>
  );
}
