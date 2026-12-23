"use client";

import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  rectSortingStrategy,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useMutation, useQuery } from "@apollo/client/react";
import { ArrowLeft, Pencil } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import type { BattlePartiesQuery as BattlePartiesData } from "@/gql/graphql";
import {
  PARTY_MAX,
  PARTY_TYPES,
  partyTypeLabel,
  partyTypeSlug,
  BATTLE_RATINGS,
  ratingOf,
  type PartyType,
} from "@/lib/battle";
import { BATTLE_FLAGS, SIZE_FLAGS } from "@/lib/owned-pokemon";
import { noteOnPage } from "@/lib/notes";
import { BattlePartiesQuery, SetBattlePartyMutation } from "../operations";
import { battleTypeHelp } from "../help/battle";
import { HeadingRow } from "./Help";
import { Loading } from "./Loading";
import { BattlePartyDialog, type PartyTarget } from "./BattlePartyDialog";
import { AccountCardShell, headerButtonClass } from "./AccountCardShell";
import { ownedName, toInput, toView, type OwnedPokemonView } from "./OwnedPokemon";
import { PartyTypeBadge } from "./PokemonBadges";
import {
  ACCOUNT_CARD_REM,
  CornerCount,
  emptyTileClass,
  PokemonTileBody,
  SLOT_GRID,
  tileClass,
} from "./PokemonTile";
import {
  GroupedAccountList,
  GroupFilterBar,
  isGroupFilterOn,
  NO_GROUP_FILTER,
  passesGroupFilter,
  useGroupInfo,
  type CardSortable,
} from "./Groups";
import { PokemonDetailsDialog } from "./PokemonDetailsDialog";
import { useAccountSearch } from "./AccountSearch";
import { useBulkFilter } from "./BulkToggle";
import { usePageScope } from "./Scope";
import { SortBy, usePageSort } from "./SortBy";
import { RatingLetter } from "./RatingLetter";
import { Alert, button } from "./ui";

type Account = BattlePartiesData["me"]["accounts"][number];

// Sensor options at module level, so they aren't new objects on every render.
const MOUSE = { activationConstraint: { distance: 4 } };
// On touch, dragging starts after a short press so swipes still scroll the page.
const TOUCH = { activationConstraint: { delay: 200, tolerance: 6 } };
const KEYBOARD = { coordinateGetter: sortableKeyboardCoordinates };

const NONE: never[] = [];

/** The tags the search offers here: the ones a party member can have. */
const PARTY_SEARCH_FLAGS = ["shiny", ...BATTLE_FLAGS] as const;

/** The party's rank as a number to sort by: S highest, unrated 0. */
function rankValue(account: Account, type: PartyType) {
  const rating = ratingOf(account.battleParties.find((p) => p.type === type)?.rating);
  return rating ? BATTLE_RATINGS.length - BATTLE_RATINGS.indexOf(rating) : 0;
}

/** Which account and slot of `type`'s parties holds the Pokémon with id `pokemonId`. */
function linkedSlot(
  accounts: Account[] | undefined,
  type: PartyType,
  pokemonId: string | null,
): { accountId: string; index: number } | null {
  if (!pokemonId || !accounts) return null;
  for (const a of accounts) {
    const members = a.battleParties.find((p) => p.type === type)?.members ?? [];
    const index = members.findIndex((m) => m.id === pokemonId);
    if (index >= 0) return { accountId: a.id, index };
  }
  return null;
}

function partyOf(account: Account, type: PartyType): PartyTarget {
  const saved = account.battleParties.find((p) => p.type === type);
  return {
    account,
    type,
    members: saved?.members.map(toView) ?? [],
    rating: saved?.rating ?? null,
    notes: account.notes.filter((n) => n.tab === "BATTLE"),
  };
}

/**
 * One type's parties across every account (/battle/fire): a card per account with its six slots,
 * empty ones dashed. The type chips switch type; "Edit Party" opens that party's editor. The search
 * picks accounts (account, group and team chips) and Pokémon (tag and text chips): accounts whose
 * party has no matching Pokémon are left out unless picked, and the other Pokémon fade. With
 * `scopeId` (/battle/fire/<id>, from the side nav) it shows only that account or group, and the
 * type links keep it. `openPokemon` (a party Pokémon's id, from a note's link) opens that Pokémon's
 * details once the parties load.
 */
export function BattleTypeView({
  type,
  scopeId,
  openPokemon,
}: {
  type: PartyType;
  scopeId?: string;
  openPokemon?: string;
}) {
  const { data, loading, error } = useQuery(BattlePartiesQuery);
  const router = useRouter();
  const pathname = usePathname();
  const [editing, setEditing] = useState<string | null>(null);
  const [picked, setPicked] = useState<{ accountId: string; index: number } | null>(null);
  // The Pokémon a note's link asked for, until its dialog is closed.
  const [linkedId, setLinkedId] = useState(openPokemon ?? null);
  const [problem, setProblem] = useState<string | null>(null);
  const [filter, setFilter] = useState(NO_GROUP_FILTER);

  const me = data?.me;
  const linked = linkedSlot(me?.accounts, type, linkedId);
  const viewing = picked ?? linked;
  const setViewing = (next: typeof picked) => {
    setPicked(next);
    if (!next && linkedId) {
      // Drop ?pokemon, so a reload doesn't open it again.
      setLinkedId(null);
      router.replace(pathname, { scroll: false });
    }
  };
  const groupInfo = useGroupInfo(me?.groups, me?.accounts);
  const bulk = useBulkFilter("battleType", me?.accounts ?? NONE);
  const pageScope = usePageScope({
    scopeId,
    all: me?.accounts,
    unscoped: bulk.shown,
    groups: me?.groups,
    groupInfo,
  });
  /** A link that keeps the side nav's filter. */
  const scoped = (href: string) => (scopeId ? `${href}/${scopeId}` : href);
  // Filtered from the side nav, the group filters don't show (the pick decides).
  const activeFilter = pageScope.scoped ? NO_GROUP_FILTER : filter;
  const {
    sorted: accounts,
    sort,
    sortBy,
  } = usePageSort(pageScope.shown, {
    page: "battleType",
    ownLabel: "Battle Order",
    extraLabel: "Party Rank",
    extraOf: (a) => rankValue(a, type),
    groupInfo,
  });
  const ownOrder = sort.key === "own";
  const search = useAccountSearch({
    accounts,
    groups: pageScope.scoped ? NONE : (me?.groups ?? NONE),
    groupInfo,
    flags: PARTY_SEARCH_FLAGS,
    placeholder: "Account, group, team, Pokémon, tag or dex number",
  });
  const shown = accounts.filter(
    (a) =>
      passesGroupFilter(activeFilter, a.groupId ? groupInfo.get(a.groupId) : undefined, a) &&
      search.matchesAccount(a) &&
      (!search.searchesPokemon ||
        search.pickedAccounts.has(a.id) ||
        partyOf(a, type).members.some((m) => search.matchesPokemon(a, m))),
  );
  const label = partyTypeLabel(type);
  const editingAccount = accounts.find((a) => a.id === editing);
  const viewingAccount = accounts.find((a) => a.id === viewing?.accountId);
  const viewingTarget =
    viewingAccount && viewing ? { ...partyOf(viewingAccount, type), index: viewing.index } : null;

  return (
    <div className="flex flex-col gap-6">
      <HeadingRow help={battleTypeHelp(label)}>
        <div className="flex flex-col gap-3">
          <Link
            href={scoped("/battle")}
            className="text-blue-text inline-flex items-center gap-1 self-start text-sm font-medium hover:underline"
          >
            <ArrowLeft size={15} aria-hidden />
            All Types
          </Link>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <span aria-hidden className="flex">
              <PartyTypeBadge type={type} size={28} />
            </span>
            {label} Parties
          </h1>
          <nav aria-label="Types" className="flex flex-wrap gap-1.5">
            {PARTY_TYPES.map((t) => (
              <Link
                key={t}
                href={scoped(`/battle/${partyTypeSlug(t)}`)}
                aria-current={t === type ? "page" : undefined}
                aria-label={`${partyTypeLabel(t)} parties`}
                className={
                  "rounded ring-offset-1 " +
                  (t === type
                    ? "ring-foreground ring-2"
                    : "opacity-70 hover:opacity-100 hover:ring-2 hover:ring-foreground/40")
                }
              >
                <PartyTypeBadge type={t} size={26} />
              </Link>
            ))}
          </nav>
        </div>
      </HeadingRow>

      {pageScope.bar}
      {me && !pageScope.missing && accounts.length > 0 && search.box}
      {me && !pageScope.missing && !pageScope.single && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <SortBy {...sortBy} />
          {!pageScope.scoped && bulk.toggle}
          {!pageScope.scoped && (
            <GroupFilterBar
              groups={me.groups}
              accounts={me.accounts}
              value={filter}
              onChange={setFilter}
            />
          )}
        </div>
      )}
      {error && <Alert tone="error">Couldn&apos;t load the parties: {error.message}</Alert>}
      {problem && <Alert tone="error">{problem}</Alert>}

      {loading && !me ? (
        <Loading label="Loading the parties" />
      ) : me && pageScope.missing ? null : me && accounts.length === 0 && !pageScope.scoped ? (
        <div className="border-border flex flex-col items-center gap-3 rounded-xl border border-dashed p-8 text-center">
          <p className="font-medium">Add an account first</p>
          <p className="text-muted max-w-sm text-sm">
            Battle parties are kept per account, one for each type plus a Generic one.
          </p>
          <Link href="/accounts" className={button.save}>
            Go to Accounts
          </Link>
          {bulk.emptyHint}
        </div>
      ) : me ? (
        shown.length === 0 ? (
          <p className="text-muted p-8 text-center text-sm">No accounts match the filters.</p>
        ) : (
          <GroupedAccountList
            accounts={shown}
            groups={groupInfo}
            tab="BATTLE"
            layout="grid"
            label="Accounts"
            cardRem={ACCOUNT_CARD_REM}
            disabled={isGroupFilterOn(activeFilter) || search.filtering || pageScope.single}
            ownOrder={ownOrder}
            onUseOwnOrder={() => sortBy.onChange({ key: "own", dir: "asc" })}
            onProblem={setProblem}
            renderCard={(account, sortable) => (
              <AccountCard
                key={account.id}
                account={account}
                sortable={sortable}
                type={type}
                label={label}
                onEdit={() => setEditing(account.id)}
                onViewSlot={(index) => setViewing({ accountId: account.id, index })}
                faded={(m) => search.searchesPokemon && !search.matchesPokemon(account, m)}
              />
            )}
          />
        )
      ) : null}

      <BattlePartyDialog
        target={editingAccount ? partyOf(editingAccount, type) : null}
        onClose={() => setEditing(null)}
      />
      <PokemonDetailsDialog target={viewingTarget} onClose={() => setViewing(null)} />
    </div>
  );
}

type Member = OwnedPokemonView & { key: string };

/** One account's card: its party slots, draggable to reorder by its header only. The Pokémon
 * inside are separately draggable, to reorder the party itself. */
function AccountCard({
  account,
  sortable,
  type,
  label,
  onEdit,
  onViewSlot,
  faded,
}: {
  account: Account;
  sortable: CardSortable;
  type: PartyType;
  label: string;
  onEdit: () => void;
  onViewSlot: (index: number) => void;
  /** Whether a Pokémon fades, because the search doesn't find it. */
  faded: (member: Member) => boolean;
}) {
  const party = partyOf(account, type);
  const [saveParty] = useMutation(SetBattlePartyMutation);
  const [slotProblem, setSlotProblem] = useState<string | null>(null);
  // While a reorder is saving, keep showing the dropped order.
  const [pendingMembers, setPendingMembers] = useState<Member[] | null>(null);

  const keyedMembers = useMemo(
    () => party.members.map((m, i): Member => ({ ...m, key: m.id ?? `slot-${i}` })),
    [party.members],
  );
  const members = pendingMembers ?? keyedMembers;
  const slots = Array.from({ length: PARTY_MAX }, (_, i) => members[i] ?? null);
  // This party's notes, its Pokémon's included (each also counts on that Pokémon's card).
  const openNotes = account.notes.filter((n) => noteOnPage(n, "BATTLE", type) && !n.done).length;

  const slotSensors = useSensors(
    useSensor(MouseSensor, MOUSE),
    useSensor(TouchSensor, TOUCH),
    useSensor(KeyboardSensor, KEYBOARD),
  );

  function onSlotDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const keys = members.map((m) => m.key);
    const from = keys.indexOf(String(active.id));
    const to = keys.indexOf(String(over.id));
    if (from === -1 || to === -1) return;
    const nextKeys = [...keys];
    nextKeys.splice(to, 0, ...nextKeys.splice(from, 1));
    const next = nextKeys.map((k) => members.find((m) => m.key === k)!);
    setPendingMembers(next);
    setSlotProblem(null);
    saveParty({
      variables: { accountId: account.id, type, members: next.map(toInput), rating: party.rating },
    })
      .catch((err: Error) => setSlotProblem(`Couldn't reorder the party: ${err.message}`))
      .finally(() => setPendingMembers(null));
  }

  return (
    <AccountCardShell
      account={account}
      sortable={sortable}
      actions={
        <>
          {party.rating && (
            <span title={`${party.rating} rank`} className="shrink-0">
              <span className="sr-only">Rank </span>
              {/* A thicker outline than rank-text's 2px, for the bigger letter on the banner. */}
              <RatingLetter
                rating={party.rating}
                className="text-3xl leading-none [-webkit-text-stroke-width:4px]"
              />
            </span>
          )}
          <button
            type="button"
            onClick={onEdit}
            aria-label={`Edit ${label} party for ${account.name}${openNotes ? ` (${openNotes} open notes)` : ""}`}
            title="Edit Party"
            className={headerButtonClass}
          >
            <Pencil size={16} aria-hidden />
            {openNotes > 0 && (
              <span
                aria-hidden
                className="bg-gold text-on-gold absolute -right-1 -top-1 grid size-4 place-items-center rounded-full text-[10px] font-semibold"
              >
                {openNotes}
              </span>
            )}
          </button>
        </>
      }
    >
      {slotProblem && <p className="text-danger-text mb-2 text-xs">{slotProblem}</p>}
      <DndContext
        sensors={slotSensors}
        collisionDetection={closestCenter}
        onDragEnd={onSlotDragEnd}
      >
        <SortableContext items={members.map((m) => m.key)} strategy={rectSortingStrategy}>
          <ol className={SLOT_GRID} aria-label={`${account.name}'s party`}>
            {slots.map((m, i) =>
              m ? (
                <PartySlotItem
                  key={m.key}
                  member={m}
                  accountName={account.name}
                  openNotes={
                    account.notes.filter(
                      (n) => n.tab === "BATTLE" && !n.done && !!m.id && n.ownedPokemonId === m.id,
                    ).length
                  }
                  onView={() => onViewSlot(i)}
                  faded={faded(m)}
                />
              ) : (
                <li key={`empty-${i}`} aria-label="Empty slot">
                  <button
                    type="button"
                    onClick={() => onViewSlot(i)}
                    aria-label={`Add a Pokémon for ${account.name}`}
                    className={emptyTileClass}
                  >
                    Empty
                  </button>
                </li>
              ),
            )}
          </ol>
        </SortableContext>
      </DndContext>
    </AccountCardShell>
  );
}

/** One Pokémon slot in an account's card: shows its details, draggable to reorder the party. */
function PartySlotItem({
  member,
  accountName,
  openNotes,
  onView,
  faded,
}: {
  member: Member;
  accountName: string;
  /** Shown faded (the search doesn't find it); full again on hover or focus. */
  faded: boolean;
  /** Open (not done) notes on this Pokémon, shown in the top-right corner like Edit Party's. */
  openNotes: number;
  onView: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: member.key,
  });
  // "XXL Charizard": the size pill on the card is hidden from screen readers.
  const name = ownedName(member, SIZE_FLAGS);

  return (
    <li ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform), transition }}>
      <button
        type="button"
        {...attributes}
        {...listeners}
        onClick={onView}
        aria-label={`${name}'s details for ${accountName}${openNotes ? ` (${openNotes} open notes)` : ""}`}
        title={name}
        className={`${tileClass(member)} cursor-grab touch-none transition-opacity active:cursor-grabbing ${isDragging ? "z-10 shadow-lg" : ""} ${faded ? "opacity-25 hover:opacity-100 focus-visible:opacity-100" : ""}`}
      >
        <PokemonTileBody
          pokemon={member}
          corner={openNotes > 0 ? <CornerCount>{openNotes}</CornerCount> : undefined}
        />
      </button>
    </li>
  );
}
