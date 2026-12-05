"use client";

import { useMutation, useQuery } from "@apollo/client/react";
import { Pencil, Plus, StickyNote, X } from "lucide-react";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { formatDueDate } from "@/lib/format-date";
import { formatCoordinates, formatTimeInGym, gymKey } from "@/lib/gyms";
import { DeleteGymMutation, AddGymMutation, GymsQuery } from "../operations";
import { gymsHelp } from "../help/gyms";
import { AccountCardShell, headerButtonClass } from "./AccountCardShell";
import { useAccountsOnlySearch } from "./AccountSearch";
import { useBulkFilter } from "./BulkToggle";
import { CopyButton } from "./CopyButton";
import { GymDialog, type Gym, type GymDialogMode } from "./GymDialog";
import {
  GroupedAccountList,
  GroupFilterBar,
  isGroupFilterOn,
  NO_GROUP_FILTER,
  passesGroupFilter,
  useGroupInfo,
  type GroupInfo,
} from "./Groups";
import { HeadingRow } from "./Help";
import { Loading } from "./Loading";
import { NotesDialog } from "./Notes";
import { ACCOUNT_CARD_REM } from "./PokemonTile";
import { usePageScope } from "./Scope";
import { SortBy, usePageSort } from "./SortBy";
import { Alert, button } from "./ui";
import { UndoBar, useUndoAfterRemove } from "./UndoBar";

const NONE: never[] = [];

// The clock the "time in gym" counters read: the time when the minute last changed, shared by
// every counter on the page. 0 on the server and while hydrating (the counters show only then).
let clock = 0;
const clockListeners = new Set<() => void>();
let clockTimer: ReturnType<typeof setInterval> | undefined;
function tickClock() {
  const now = Date.now();
  if (Math.floor(now / 60_000) !== Math.floor(clock / 60_000)) {
    clock = now;
    for (const listener of clockListeners) listener();
  }
}
function subscribeClock(listener: () => void) {
  clockListeners.add(listener);
  if (!clockTimer) {
    tickClock();
    clockTimer = setInterval(tickClock, 5_000);
  }
  return () => {
    clockListeners.delete(listener);
    if (clockListeners.size === 0) {
      clearInterval(clockTimer);
      clockTimer = undefined;
    }
  };
}
/** Now, updated each minute; 0 until the page is running in the browser. */
const useMinuteClock = () =>
  useSyncExternalStore(
    subscribeClock,
    () => clock || Date.now(),
    () => 0,
  );

const byAdded = (a: Gym, b: Gym) => a.addedAt.localeCompare(b.addedAt) || a.id.localeCompare(b.id);

/**
 * Gyms: where each account has a Pokémon right now. A card per account (dragged to reorder, boxed
 * by group): + adds a gym, and each gym shows its name, coordinates (with a copy button) and when
 * it went in, with how long ago as days:hours:minutes. The pencil edits it, × removes it (with
 * Undo). The + on a group's label adds one gym to every account of the group shown.
 */
export function GymsTracker({ scopeId }: { scopeId?: string } = {}) {
  const { data, loading, error } = useQuery(GymsQuery);
  const [deleteGym] = useMutation(DeleteGymMutation);
  const [addGym] = useMutation(AddGymMutation);
  const [dialog, setDialog] = useState<GymDialogMode | null>(null);
  // The last gym removed, while its Undo bar shows.
  const [removed, setRemoved] = useState<{ gym: Gym; accountName: string } | null>(null);
  const removal = useUndoAfterRemove();
  const [notesFor, setNotesFor] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [groupFilter, setGroupFilter] = useState(NO_GROUP_FILTER);
  const now = useMinuteClock();

  const me = data?.me;
  const allGyms: Gym[] = me?.gyms ?? NONE;
  const groupInfo = useGroupInfo(me?.groups, me?.accounts);
  const bulk = useBulkFilter("gyms", me?.accounts ?? NONE);
  const pageScope = usePageScope({
    scopeId,
    all: me?.accounts,
    unscoped: bulk.shown,
    groups: me?.groups,
    groupInfo,
  });
  const gymsOf = (accountId: string) =>
    allGyms.filter((g) => g.accountId === accountId).sort(byAdded);
  const {
    sorted: accounts,
    sort,
    sortBy,
  } = usePageSort(pageScope.shown, {
    page: "gyms",
    ownLabel: "Gym Order",
    extraLabel: "Gym Count",
    extraOf: (a) => gymsOf(a.id).length,
    groupInfo,
  });

  // Each gym once (by its coordinates) as a search chip, found by its name or coordinates.
  const items = (() => {
    const byKey = new Map<string, { id: string; label: string; text: string[] }>();
    for (const g of allGyms) {
      const key = gymKey(g.latitude, g.longitude);
      const coordinates = formatCoordinates(g.latitude, g.longitude);
      const known = byKey.get(key);
      if (known && (!g.name || known.text.includes(g.name))) continue;
      byKey.set(key, {
        id: key,
        label: known?.label ?? (g.name || coordinates),
        text: [...(known?.text ?? [coordinates]), ...(g.name ? [g.name] : [])],
      });
    }
    return [...byKey.values()];
  })();
  const itemOf = new Map(items.map((i) => [i.id, i]));
  const search = useAccountsOnlySearch({
    accounts,
    groups: pageScope.scoped ? NONE : (me?.groups ?? NONE),
    groupInfo,
    items,
    itemLabel: "Gym",
    placeholder: "Account, group, team, gym name or coordinates",
  });
  type Account = (typeof accounts)[number];
  const gymMatches = (account: Account, g: Gym) =>
    search.matchesItem(account, itemOf.get(gymKey(g.latitude, g.longitude))!);
  const shownGymsOf = (account: Account) =>
    search.searchesItems
      ? gymsOf(account.id).filter((g) => gymMatches(account, g))
      : gymsOf(account.id);

  // Filtered from the side nav, the group filters don't show (the pick decides).
  const activeGroupFilter = pageScope.scoped ? NO_GROUP_FILTER : groupFilter;
  const dragOff = search.filtering || isGroupFilterOn(activeGroupFilter) || pageScope.single;
  const sections = accounts
    .filter((a) =>
      passesGroupFilter(activeGroupFilter, a.groupId ? groupInfo.get(a.groupId) : undefined, a),
    )
    .filter(
      (a) =>
        search.matchesAccount(a) &&
        (!search.searchesItems || shownGymsOf(a).length > 0 || search.matches(a)),
    );
  const total = sections.reduce((sum, a) => sum + shownGymsOf(a).length, 0);
  const notesAccount = accounts.find((a) => a.id === notesFor) ?? null;
  const nameOf = (accountId: string) => me?.accounts.find((a) => a.id === accountId)?.name ?? "";

  function remove(gym: Gym) {
    if (!me) return;
    setProblem(null);
    setRemoved({ gym, accountName: nameOf(gym.accountId) });
    const deleted = deleteGym({
      variables: { id: gym.id },
      optimisticResponse: {
        deleteGym: {
          __typename: "User",
          id: me.id,
          gyms: me.gyms.filter((g) => g.id !== gym.id),
        },
      },
    }).then(
      () => true,
      (err: Error) => {
        setRemoved(null);
        setProblem(`Couldn't remove the gym: ${err.message}`);
        return false;
      },
    );
    removal.removing(deleted);
  }

  function undo() {
    if (!removed) return;
    const { gym } = removed;
    setRemoved(null);
    removal.afterRemoved(() =>
      addGym({
        variables: {
          accountIds: [gym.accountId],
          input: {
            latitude: gym.latitude,
            longitude: gym.longitude,
            name: gym.name,
            addedAt: gym.addedAt,
          },
        },
      }).catch((err: Error) => setProblem(`Couldn't put the gym back: ${err.message}`)),
    );
  }

  const groupAdd = ({ group }: GroupInfo) => {
    const members = sections.filter((a) => a.groupId === group.id);
    if (members.length === 0) return null;
    return (
      <button
        type="button"
        onClick={() =>
          setDialog({ kind: "add", accountIds: members.map((a) => a.id), target: group.name })
        }
        aria-label={`Add Gym to the ${group.name} Group`}
        title="Add Gym to Group"
        className="grid size-7 shrink-0 place-items-center rounded-md hover:bg-current/15"
      >
        <Plus size={16} aria-hidden />
      </button>
    );
  };

  return (
    <div className="flex flex-col gap-6">
      <HeadingRow help={gymsHelp}>
        <h1 className="text-2xl font-bold tracking-tight">Gyms</h1>
        <p className="text-muted mt-1 text-sm">
          Where each account has a Pokémon in a gym, and for how long (days:hours:minutes).
        </p>
      </HeadingRow>

      {error && <Alert tone="error">Couldn&apos;t load the gyms: {error.message}</Alert>}
      {problem && <Alert tone="error">{problem}</Alert>}

      {loading && !me ? (
        <Loading label="Loading the gyms" />
      ) : me && pageScope.missing ? (
        pageScope.bar
      ) : me && accounts.length === 0 && !pageScope.scoped ? (
        <div className="border-border flex flex-col items-center gap-3 rounded-xl border border-dashed p-8 text-center">
          <p className="font-medium">Add an account first</p>
          <p className="text-muted max-w-sm text-sm">Gyms are kept per account.</p>
          <Link href="/accounts" className={button.save}>
            Go to Accounts
          </Link>
          {bulk.emptyHint}
        </div>
      ) : me ? (
        <>
          {pageScope.bar}
          {search.box}

          <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
            {!pageScope.single && <SortBy {...sortBy} />}
            {!pageScope.scoped && bulk.toggle}
            {!pageScope.scoped && (
              <GroupFilterBar
                groups={me.groups}
                accounts={me.accounts}
                value={groupFilter}
                onChange={setGroupFilter}
              />
            )}
          </div>

          <p className="text-sm" role="status">
            <span className="font-semibold">{total}</span>{" "}
            {search.filtering ? "matching gyms" : total === 1 ? "gym" : "gyms"}
          </p>

          {sections.length === 0 && (
            <p className="text-muted border-border rounded-xl border border-dashed p-6 text-center text-sm">
              Nothing matches. Try another search or filter.
            </p>
          )}

          <GroupedAccountList
            accounts={sections}
            groups={groupInfo}
            tab="GYMS"
            label="Accounts"
            ownOrder={sort.key === "own"}
            onUseOwnOrder={() => sortBy.onChange({ key: "own", dir: "asc" })}
            disabled={dragOff}
            onProblem={setProblem}
            layout="grid"
            cardRem={ACCOUNT_CARD_REM}
            groupActions={groupAdd}
            renderCard={(account, sortable) => {
              const gyms = shownGymsOf(account);
              const openNotes = account.notes.filter((n) => n.tab === "GYMS" && !n.done).length;
              return (
                <AccountCardShell
                  key={account.id}
                  account={account}
                  sortable={sortable}
                  actions={
                    <>
                      <span className="text-sm font-semibold tabular-nums">
                        <span className="sr-only">Gyms: </span>
                        {gymsOf(account.id).length}
                      </span>
                      <button
                        type="button"
                        onClick={() => setNotesFor(account.id)}
                        aria-label={`Gyms notes for ${account.name}${
                          openNotes ? ` (${openNotes} open)` : ""
                        }`}
                        title="Notes"
                        className={`${headerButtonClass} w-auto min-w-8 gap-0.5 px-1`}
                      >
                        <StickyNote size={15} aria-hidden />
                        {openNotes > 0 && (
                          <span className="text-xs font-semibold">{openNotes}</span>
                        )}
                      </button>
                    </>
                  }
                >
                  <ol
                    className="flex w-[22.25rem] max-w-[calc(100vw-4.5rem)] flex-col gap-1"
                    aria-label={`${account.name}'s gyms`}
                  >
                    {gyms.map((gym) => (
                      <GymRow
                        key={gym.id}
                        gym={gym}
                        now={now}
                        onEdit={() => setDialog({ kind: "edit", gym })}
                        onRemove={() => remove(gym)}
                      />
                    ))}
                    <li>
                      <button
                        type="button"
                        onClick={() =>
                          setDialog({ kind: "add", accountIds: [account.id], target: account.name })
                        }
                        aria-label={`Add Gym to ${account.name}`}
                        className="border-border text-muted hover:bg-highlight hover:text-foreground flex w-full items-center justify-center gap-1.5 rounded-lg border-2 border-dashed py-2 text-sm font-medium transition-colors"
                      >
                        <Plus size={16} aria-hidden />
                        Add Gym
                      </button>
                    </li>
                  </ol>
                </AccountCardShell>
              );
            }}
          />
        </>
      ) : null}

      <GymDialog
        mode={dialog}
        accounts={me?.accounts ?? NONE}
        gyms={allGyms}
        onClose={() => setDialog(null)}
      />
      <UndoBar open={!!removed} resetKey={removed} onUndo={undo} onExpire={() => setRemoved(null)}>
        {removed && (
          <>
            Removed{" "}
            {removed.gym.name || formatCoordinates(removed.gym.latitude, removed.gym.longitude)}{" "}
            from {removed.accountName}.
          </>
        )}
      </UndoBar>
      <NotesDialog account={notesAccount} tab="GYMS" onClose={() => setNotesFor(null)} />
    </div>
  );
}

/**
 * One gym: copy (the coordinates only), then its name, coordinates and when it went in (with how
 * long ago, once the page runs in the browser), then edit and remove.
 */
function GymRow({
  gym,
  now,
  onEdit,
  onRemove,
}: {
  gym: Gym;
  now: number;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const coordinates = formatCoordinates(gym.latitude, gym.longitude);
  const label = gym.name || coordinates;
  const added = new Date(gym.addedAt);
  const time = now ? formatTimeInGym(added, new Date(now)) : null;
  const iconButton =
    "text-muted hover:text-foreground hover:bg-highlight grid size-8 shrink-0 place-items-center rounded-md";
  return (
    <li
      aria-label={label}
      className="border-border bg-background/40 flex items-center gap-1 rounded-lg border p-1"
    >
      <CopyButton
        text={coordinates}
        what={`coordinates of ${label}`}
        className={iconButton}
        size={16}
      />
      <div className="min-w-0 flex-1 py-0.5 leading-snug">
        {gym.name && <p className="text-sm font-semibold break-words">{gym.name}</p>}
        <p className="text-sm tabular-nums">{coordinates}</p>
        <p className="text-muted text-xs">
          Added {formatDueDate(added)}
          {time && (
            <>
              {" "}
              <span title={time.long} className="font-semibold tabular-nums">
                ({time.short})
              </span>
              <span className="sr-only">, {time.long} ago</span>
            </>
          )}
        </p>
      </div>
      <button
        type="button"
        onClick={onEdit}
        aria-label={`Edit ${label}`}
        title="Edit Gym"
        className={iconButton}
      >
        <Pencil size={15} aria-hidden />
      </button>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove ${label}`}
        title="Remove Gym"
        className={iconButton}
      >
        <X size={16} aria-hidden />
      </button>
    </li>
  );
}
