"use client";

import { Menu, MenuButton, MenuItem, MenuItems, MenuSeparator } from "@headlessui/react";
import { useMutation } from "@apollo/client/react";
import { ArrowDown, ArrowUp, EllipsisVertical, StickyNote } from "lucide-react";
import { useMemo, useState, type CSSProperties, type ReactNode } from "react";
import type { AccountFieldsFragment, NoteFieldsFragment } from "@/gql/graphql";
import {
  DEFAULT_SORT,
  DESCENDING_FIRST,
  sortAccounts,
  type AccountSortKey,
} from "@/lib/account-sort";
import {
  accountPatchSchema,
  fieldError,
  formatFriendCode,
  NAME_MAX,
  TRACKED_COUNTS,
  updatedAtKey,
  type AccountPatch,
} from "@/lib/accounts";
import { gameImage, ITEM_ICONS } from "@/lib/game-images";
import { TEAM_INFO, TEAMS, type Team } from "@/lib/teams";
import { describeUpdated } from "@/lib/updated";
import {
  DeleteAccountMutation,
  SetMainAccountMutation,
  UpdateAccountMutation,
} from "../operations";
import { CopyButton } from "./CopyButton";
import { AccountMarks } from "./AccountMarks";
import { ConfirmDelete } from "./Dialog";
import { GroupedRows, TableDragContext, useTableDrag, type RowSortable } from "./DraggableRows";
import { EditableCell } from "./EditableCell";
import { GroupMenuSection, NewGroupDialog } from "./GroupDialogs";
import { groupStripStyle, type Group, type GroupInfo } from "./Groups";
import { useGeneralSort } from "./SortBy";
import { TeamEmblem } from "./TeamChip";
import { Alert, iconButton, togglePill } from "./ui";

export type DashboardAccount = AccountFieldsFragment & {
  notes: NoteFieldsFragment[];
  position: string;
};

type Column = {
  key: string;
  label: string;
  sortKey?: AccountSortKey;
  numeric?: boolean;
  /** The heading may wrap onto two lines (the column is kept narrow). */
  wrap?: boolean;
  /** A picture shown as the heading instead of the label (which becomes its tooltip). */
  image?: string;
  className?: string;
};

/** Number columns sit a little closer together than the others, so the table fits 1440px. */
const NUMBER_PADDING = "px-1.5";

/**
 * The box a picture heading (the counts) is fitted into, in CSS pixels. The pictures are trimmed
 * of the empty space around them first, so they all look the same size: round ones are as tall as
 * the box, and the raid passes, which are wide, get the extra width. It just fits a `min-w-12`
 * column.
 */
const HEADING_IMAGE = { width: 36, height: 28 };

/**
 * A soft dark edge round a picture heading, so the green and blue raid passes stand out on the
 * light themes' green and blue headers (it can't be seen on the dark themes, which don't need it).
 */
const HEADING_IMAGE_EDGE =
  "[filter:drop-shadow(0_0_1px_rgb(0_0_0/0.6))_drop-shadow(0_0_1px_rgb(0_0_0/0.6))]";

const COLUMNS: Column[] = [
  { key: "name", label: "Name", sortKey: "name", className: "min-w-36" },
  { key: "team", label: "Team", sortKey: "team", className: "min-w-28" },
  { key: "level", label: "Level", sortKey: "level", numeric: true, className: "min-w-12" },
  { key: "friendCode", label: "Friend Code", className: "min-w-40" },
  { key: "referralCode", label: "Referral Code", wrap: true, className: "min-w-24" },
  // The table fills the page, so columns grow on wide screens. These are their smallest sizes:
  // the counts' headings are pictures and their numbers set the width, so the table still fits a
  // 1440px screen with the side nav open (with room to spare: CI's Linux fonts are a little
  // wider). A bigger number widens its column.
  {
    key: "raidPasses",
    label: "Raid Passes",
    sortKey: "raidPasses",
    numeric: true,
    image: ITEM_ICONS.raidPasses,
    className: "min-w-12",
  },
  {
    key: "remoteRaidPasses",
    label: "Remote Raid Passes",
    sortKey: "remoteRaidPasses",
    numeric: true,
    image: ITEM_ICONS.remoteRaidPasses,
    className: "min-w-12",
  },
  {
    key: "maxParticles",
    label: "Max Particles",
    sortKey: "maxParticles",
    numeric: true,
    image: ITEM_ICONS.maxParticles,
    className: "min-w-12",
  },
  {
    key: "coins",
    label: "Coins",
    sortKey: "coins",
    numeric: true,
    image: ITEM_ICONS.coins,
    className: "min-w-12",
  },
  {
    key: "rareCandy",
    label: "Rare Candy",
    sortKey: "rareCandy",
    numeric: true,
    image: ITEM_ICONS.rareCandy,
    className: "min-w-12",
  },
  {
    key: "rareCandyXl",
    label: "Rare Candy XL",
    sortKey: "rareCandyXl",
    numeric: true,
    image: ITEM_ICONS.rareCandyXl,
    className: "min-w-12",
  },
];

/**
 * The General tab's table of accounts. Every cell edits in place, like a spreadsheet. Column
 * headers sort; rows drag by their grip to reorder (while sorted by a column, a drag saves the
 * order shown, with the move, as Your Order and switches to it).
 */
export function AccountsTable({
  accounts,
  groups,
  groupInfo,
  onOpenNotes,
  toolbar,
  filtering = false,
  fixedOrder = false,
}: {
  accounts: DashboardAccount[];
  /** Whether a search is narrowing the accounts (dragging is off, and an empty table says so). */
  filtering?: boolean;
  /** One account (filtered from the side nav): no Your Order row and no dragging. */
  fixedOrder?: boolean;
  /** Shown at the end of the row above the table (the Show bulk accounts switch). */
  toolbar?: ReactNode;
  groups: readonly Group[];
  groupInfo: Map<string, GroupInfo>;
  onOpenNotes: (account: DashboardAccount) => void;
}) {
  const [sort, setSort] = useGeneralSort();
  const [update] = useMutation(UpdateAccountMutation);
  const [setMainAccount] = useMutation(SetMainAccountMutation);
  const [remove, { loading: deleting }] = useMutation(DeleteAccountMutation);
  const [problem, setProblem] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<DashboardAccount | null>(null);
  const [newGroupFor, setNewGroupFor] = useState<DashboardAccount | null>(null);

  const custom = sort.key === "custom";
  const sorted = useMemo(
    () =>
      custom
        ? accounts
        : sortAccounts(accounts, sort, {
            groupNameOf: (a) => (a.groupId ? (groupInfo.get(a.groupId)?.group.name ?? null) : null),
          }),
    [accounts, sort, custom, groupInfo],
  );
  const drag = useTableDrag(sorted, {
    disabled: filtering || fixedOrder,
    groups: groupInfo,
    tab: "GENERAL",
    ownOrder: custom,
    onUseOwnOrder: () => setSort(DEFAULT_SORT),
    onProblem: setProblem,
  });

  function save(account: DashboardAccount, patch: AccountPatch) {
    setProblem(null);
    const clean = accountPatchSchema.parse(patch);
    // The server stamps a count that changes; do the same here so its tooltip is right at once.
    const now = new Date().toISOString();
    const stamps = Object.fromEntries(
      TRACKED_COUNTS.filter((k) => clean[k] !== undefined && clean[k] !== account[k]).map((k) => [
        updatedAtKey(k),
        now,
      ]),
    );
    update({
      variables: { id: account.id, input: clean },
      optimisticResponse: {
        updateAccount: { ...stripNotes(account), ...clean, ...stamps, __typename: "GoAccount" },
      },
    }).catch((err: Error) => setProblem(`Couldn't save ${account.name}: ${err.message}`));
  }

  /** Make it the main account (starred, moved to the top of Your Order), or stop it being main. */
  function setMain(account: DashboardAccount, main: boolean) {
    setProblem(null);
    setMainAccount({ variables: { id: account.id, main } }).catch((err: Error) =>
      setProblem(`Couldn't change the main account: ${err.message}`),
    );
  }

  function headerClick(key: AccountSortKey) {
    if (sort.key === key) setSort({ key, dir: sort.dir === "asc" ? "desc" : "asc" });
    else setSort({ key, dir: DESCENDING_FIRST.includes(key) ? "desc" : "asc" });
  }

  return (
    <div className="flex flex-col gap-3">
      {!fixedOrder && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <button
            type="button"
            onClick={() => setSort(DEFAULT_SORT)}
            aria-pressed={custom}
            className={
              "rounded-full border px-3 py-1 font-medium transition-colors " +
              (custom ? "border-brand bg-brand text-on-brand" : togglePill.offMuted)
            }
          >
            Your Order
          </button>
          <span className="text-muted">
            {custom
              ? "Drag a row by its grip to reorder. Click a column heading to sort."
              : "Sorted by a column. Dragging a row saves this order as Your Order."}
          </span>
          {toolbar && <div className="sm:ml-auto">{toolbar}</div>}
        </div>
      )}

      {problem && <Alert tone="error">{problem}</Alert>}

      <div className="border-border bg-surface relative w-full overflow-x-auto rounded-xl border">
        <TableDragContext drag={drag}>
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-border text-muted border-b text-left text-xs">
                <th className="w-8" aria-label="Reorder" />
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
                      `${col.numeric ? NUMBER_PADDING : "px-2"} py-2 align-bottom font-semibold ` +
                      `${col.className ?? ""} ` +
                      (col.wrap ? "leading-tight " : "whitespace-nowrap ") +
                      (col.numeric ? "text-right " : "") +
                      (i === 0 ? "bg-surface sticky left-0 z-[1]" : "")
                    }
                  >
                    {col.sortKey ? (
                      <SortButton
                        label={col.label}
                        image={col.image}
                        active={sort.key === col.sortKey}
                        dir={sort.dir}
                        onClick={() => headerClick(col.sortKey!)}
                      />
                    ) : (
                      col.label
                    )}
                  </th>
                ))}
                <th scope="col" className="px-2 py-2 align-bottom font-semibold">
                  Notes
                </th>
                <th className="w-10" aria-label="Actions" />
              </tr>
            </thead>
            <GroupedRows
              drag={drag}
              colSpan={COLUMNS.length + 3}
              renderRow={(account, row) => (
                <AccountRow
                  account={account}
                  row={row}
                  groups={groups}
                  groupInfo={account.groupId ? groupInfo.get(account.groupId) : undefined}
                  onNewGroup={() => setNewGroupFor(account)}
                  onProblem={setProblem}
                  onSave={(patch) => save(account, patch)}
                  onSetMain={(main) => setMain(account, main)}
                  onOpenNotes={() => onOpenNotes(account)}
                  onDelete={() => setToDelete(account)}
                />
              )}
            />
            {sorted.length === 0 && (
              <tbody>
                <tr>
                  <td colSpan={COLUMNS.length + 3} className="text-muted px-3 py-6 text-center">
                    {filtering
                      ? "Nothing matches. Try another search."
                      : "Every account is a bulk account. Turn on Show bulk accounts to see them."}
                  </td>
                </tr>
              </tbody>
            )}
          </table>
        </TableDragContext>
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
  image,
  active,
  dir,
  onClick,
}: {
  label: string;
  image?: string;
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
        // A wrapped heading lines up with its column (right for numbers).
        "inline-flex items-center gap-1 [text-align:inherit] hover:underline " +
        (active ? "text-foreground" : "")
      }
    >
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element -- Cloudinary sizes it (src/lib/game-images.ts)
        <img
          src={gameImage(image, { width: HEADING_IMAGE.width, trim: true })}
          alt={label}
          title={label}
          // A style, because Tailwind's own "height: auto" beats a height attribute.
          style={HEADING_IMAGE}
          className={`shrink-0 object-contain ${HEADING_IMAGE_EDGE}`}
        />
      ) : (
        label
      )}
      {active && <Icon size={12} aria-hidden />}
    </button>
  );
}

function AccountRow({
  account,
  row: { setNode, style, grip, cellBg },
  groups,
  groupInfo,
  onNewGroup,
  onProblem,
  onSave,
  onSetMain,
  onOpenNotes,
  onDelete,
}: {
  account: DashboardAccount;
  row: RowSortable;
  groups: readonly Group[];
  groupInfo: GroupInfo | undefined;
  onNewGroup: () => void;
  onProblem: (message: string | null) => void;
  onSave: (patch: AccountPatch) => void;
  onSetMain: (main: boolean) => void;
  onOpenNotes: () => void;
  onDelete: () => void;
}) {
  const name = account.name;
  const openNotes = account.notes.filter((n) => n.tab === "GENERAL" && !n.done).length;

  const text = (key: "name" | "friendCode" | "referralCode") => (raw: string) =>
    fieldError(key, raw);
  const number = (key: "level" | (typeof TRACKED_COUNTS)[number]) => (raw: string) =>
    fieldError(key, raw.trim() === "" ? NaN : Number(raw.replace(/,/g, "")));
  const toNumber = (raw: string) => Number(raw.replace(/,/g, ""));

  const cell = (children: ReactNode, extra = "", style?: CSSProperties, padding = "px-2") => (
    <td className={`${padding} py-1.5 align-middle ${extra}`} style={style}>
      {children}
    </td>
  );

  return (
    <tr ref={setNode} style={style} className="border-border border-t">
      <td className="pl-2">{grip}</td>
      {cell(
        <EditableCell
          label={`Name for ${name}`}
          value={account.name}
          validate={text("name")}
          onSave={(v) => onSave({ name: v })}
          maxLength={NAME_MAX}
          display={
            // Room for a typical 15-character trainer name (NAME_MAX) and its marks. Only unusually
            // wide ones (all W's or M's) are cut short, shown whole on hover.
            <span className="flex max-w-52 items-center gap-1.5">
              <span className="min-w-0 truncate font-medium" title={account.name}>
                {account.name}
              </span>
              <AccountMarks account={account} />
            </span>
          }
        />,
        `${cellBg} sticky left-0 z-[1]`,
        groupStripStyle(groupInfo),
      )}
      {cell(<TeamSelect name={name} team={account.team} onChange={(team) => onSave({ team })} />)}
      {cell(
        <EditableCell
          label={`Level for ${name}`}
          value={String(account.level)}
          validate={number("level")}
          onSave={(v) => onSave({ level: toNumber(v) })}
          numeric
        />,
        "",
        undefined,
        NUMBER_PADDING,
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
      {TRACKED_COUNTS.map((key) => (
        <td key={key} className={`${NUMBER_PADDING} py-1.5 align-middle`}>
          <EditableCell
            label={`${COLUMNS.find((c) => c.key === key)!.label} for ${name}`}
            value={String(account[key])}
            display={account[key].toLocaleString()}
            validate={number(key)}
            onSave={(v) => onSave({ [key]: toNumber(v) })}
            hint={() => describeUpdated(account[updatedAtKey(key)])}
            numeric
          />
        </td>
      ))}
      {cell(
        <button
          type="button"
          onClick={onOpenNotes}
          aria-label={`Notes for ${name}${openNotes ? ` (${openNotes} open)` : ""}`}
          className={iconButton.notes}
        >
          <StickyNote size={16} aria-hidden />
          {openNotes > 0 && (
            <span className="text-foreground text-xs font-semibold">{openNotes}</span>
          )}
        </button>,
      )}
      <td className="pr-2">
        <Menu>
          <MenuButton aria-label={`More for ${name}`} className={`${iconButton.plain} size-8`}>
            <EllipsisVertical size={16} aria-hidden />
          </MenuButton>
          <MenuItems
            anchor="bottom end"
            className="border-border bg-surface z-20 mt-1 max-h-[min(24rem,var(--anchor-max-height))] w-52 overflow-y-auto rounded-xl border p-1 text-sm shadow-lg outline-none"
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
            <MenuSeparator className="bg-border my-1 h-px" />
            <GroupMenuSection
              accountId={account.id}
              accountName={name}
              groupId={account.groupId}
              groups={groups}
              onNewGroup={onNewGroup}
              onProblem={onProblem}
            />
            <MenuSeparator className="bg-border my-1 h-px" />
            <MenuItem>
              <button
                type="button"
                onClick={() => onSave({ bulk: !account.bulk })}
                className="flex w-full rounded-md px-3 py-2 data-focus:bg-highlight"
              >
                {account.bulk ? "Unmark as Bulk" : "Mark as Bulk"}
              </button>
            </MenuItem>
            <MenuItem disabled={account.main}>
              <button
                type="button"
                onClick={() => onSave({ favorite: !account.favorite })}
                title={account.main ? "The main account is always a favorite" : undefined}
                className="flex w-full rounded-md px-3 py-2 data-disabled:opacity-60 data-focus:bg-highlight"
              >
                {account.favorite ? "Unmark as Favorite" : "Mark as Favorite"}
              </button>
            </MenuItem>
            <MenuItem>
              <button
                type="button"
                onClick={() => onSetMain(!account.main)}
                className="flex w-full rounded-md px-3 py-2 data-focus:bg-highlight"
              >
                {account.main ? "Unmark as Main" : "Mark as Main"}
              </button>
            </MenuItem>
            <MenuSeparator className="bg-border my-1 h-px" />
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
    // Block-level flex, so it centers in the row instead of sitting on a text line.
    <span className="flex items-center gap-1.5">
      <TeamEmblem team={team} size={18} outline="white" />
      <select
        aria-label={`Team for ${name}`}
        value={team}
        onChange={(e) => onChange(e.target.value as Team)}
        className="white-options team-chip-select focus-visible:outline-brand-text cursor-pointer rounded-full border border-transparent py-0.5 pr-6 pl-2 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2"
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
