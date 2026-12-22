import { randomUUID } from "node:crypto";
import { Types } from "mongoose";
import {
  EXPORT_FORMAT,
  EXPORT_VERSION,
  type AccountExport,
  type AccountExportFile,
  type ExportedAccount,
} from "../../lib/account-transfer";
import { ACCOUNT_DEFAULTS, accountNameKey } from "../../lib/accounts";
import { gymKey } from "../../lib/gyms";
import { BUILT_IN_KEYS, CUSTOM_MEDAL_LIMIT, isLegacyMedal, legacyEntry } from "../../lib/medals";
import { NOTE_TAG_LIMIT, DEFAULT_TAG_COLOR, isNoteSubTab, type NoteTab } from "../../lib/notes";
import {
  NO_DETAILS,
  OWNED_POKEMON_FLAGS,
  ownedKey,
  type OwnedPokemon,
} from "../../lib/owned-pokemon";
import { positionsAfter, sortByPosition } from "../../lib/position";
import { compareOutboxPosition, isTradeFlag, QUANTITY_MAX } from "../../lib/trade";
import { sortLetters, UNOWN_VARIANTS } from "../../lib/unown";
import { COLUMN_LIMIT, trimSlots, WISHLIST_FLAGS, WISHLIST_TAG_LIMIT } from "../../lib/wishlist";
import { WORKING_ON_BOARD_LIMIT } from "../../lib/working-on";
import {
  AccountGroupModel,
  BattlePartyModel,
  GoAccountModel,
  GymModel,
  LuckyPairModel,
  MedalDefinitionModel,
  MedalProgressModel,
  NoteModel,
  NoteTagModel,
  RaidedBossModel,
  TradeFodderModel,
  UnownModel,
  UserModel,
  WishlistColumnModel,
  WishlistMarkModel,
  WishlistTagModel,
  type AccountGroupDoc,
  type BattlePartyDoc,
  type GoAccountDoc,
  type GymDoc,
  type LuckyPairDoc,
  type MedalDefinitionDoc,
  type MedalProgressDoc,
  type NoteDoc,
  type NoteTagDoc,
  type RaidedBossDoc,
  type TradeFodderDoc,
  type UnownDoc,
  type WishlistColumnDoc,
  type WishlistMarkDoc,
  type WishlistTagDoc,
  type WorkingOnBoardDoc,
} from "../db/models";
import { tagsOfNote } from "./note-tags";

// Export Accounts and Import Accounts (the file format is in src/lib/account-transfer.ts). An
// import adds only accounts whose names are new to the owner, and brings along only the groups,
// tags, Wishlist columns and medals those accounts use, plus the Currently Working On boards the
// owner doesn't have yet (by name): importing nothing new changes nothing.

/** The account fields an import copies as they are (the rest are worked out). */
const ACCOUNT_FIELDS = [
  "name",
  "team",
  "level",
  "friendCode",
  "referralCode",
  "raidPasses",
  "remoteRaidPasses",
  "maxParticles",
  "coins",
  "rareCandy",
  "rareCandyXl",
  "raidPassesUpdatedAt",
  "remoteRaidPassesUpdatedAt",
  "maxParticlesUpdatedAt",
  "coinsUpdatedAt",
  "medalsUpdatedAt",
  "rareCandyUpdatedAt",
  "rareCandyXlUpdatedAt",
  "bulk",
] as const satisfies readonly (keyof ExportedAccount)[];

const iso = (d: Date | null | undefined) => (d ? new Date(d).toISOString() : null);

/**
 * The owner's accounts (in General order) with everything tracked for them, and their Currently
 * Working On `boards` (in order), as an export file.
 */
export async function buildExport(
  ownerId: Types.ObjectId,
  accounts: GoAccountDoc[],
  tags: NoteTagDoc[],
  boards: WorkingOnBoardDoc[],
): Promise<AccountExportFile> {
  const accountId = { $in: accounts.map((a) => a._id) };
  const [
    groups,
    notes,
    parties,
    fodder,
    gyms,
    unowns,
    progress,
    marks,
    columns,
    defs,
    pairs,
    wishlistTags,
    raided,
  ] = await Promise.all([
    AccountGroupModel.find({ ownerId }).sort({ createdAt: 1 }).lean<AccountGroupDoc[]>(),
    NoteModel.find({ ownerId, accountId }).sort({ createdAt: 1 }).lean<NoteDoc[]>(),
    BattlePartyModel.find({ ownerId, accountId }).lean<BattlePartyDoc[]>(),
    TradeFodderModel.find({ ownerId, accountId }).sort({ createdAt: 1 }).lean<TradeFodderDoc[]>(),
    GymModel.find({ ownerId, accountId }).sort({ addedAt: 1 }).lean<GymDoc[]>(),
    UnownModel.find({ ownerId, accountId }).lean<UnownDoc[]>(),
    MedalProgressModel.find({ ownerId, accountId }).lean<MedalProgressDoc[]>(),
    WishlistMarkModel.find({ ownerId, accountId }).lean<WishlistMarkDoc[]>(),
    WishlistColumnModel.find({ ownerId }).lean<WishlistColumnDoc[]>(),
    MedalDefinitionModel.find({ ownerId }).sort({ createdAt: 1 }).lean<MedalDefinitionDoc[]>(),
    LuckyPairModel.find({ ownerId }).lean<LuckyPairDoc[]>(),
    WishlistTagModel.find({ ownerId }).sort({ createdAt: 1 }).lean<WishlistTagDoc[]>(),
    RaidedBossModel.find({ ownerId, accountId }).sort({ _id: 1 }).lean<RaidedBossDoc[]>(),
  ]);

  const groupName = new Map(groups.map((g) => [g._id.toString(), g.name]));
  const wishlistTagName = new Map(wishlistTags.map((t) => [t._id.toString(), t.name]));
  const accountName = new Map(accounts.map((a) => [a._id.toString(), a.name]));
  const sortedColumns = sortByPosition(columns);
  const columnIndex = new Map(sortedColumns.map((c, i) => [c._id.toString(), i]));
  const byAccount = <T extends { accountId: Types.ObjectId }>(docs: T[]) => {
    const map = new Map<string, T[]>();
    for (const d of docs) {
      const key = d.accountId.toString();
      map.set(key, [...(map.get(key) ?? []), d]);
    }
    return map;
  };
  const notesOf = byAccount(notes);
  const partiesOf = byAccount(parties);
  // In each account's own Outbox order, which the import keeps.
  const fodderOf = byAccount(fodder.sort(compareOutboxPosition));
  const gymsOf = byAccount(gyms);
  const unownOf = new Map(unowns.map((u) => [u.accountId.toString(), u]));
  const progressOf = byAccount(progress);
  const marksOf = byAccount(marks);
  const raidedOf = byAccount(raided);
  const friendsOf = new Map<string, string[]>();
  for (const pair of pairs) {
    const [a, b] = pair.accountIds.map(String);
    if (!a || !b || !accountName.has(a) || !accountName.has(b)) continue;
    friendsOf.set(a, [...(friendsOf.get(a) ?? []), accountName.get(b)!]);
    friendsOf.set(b, [...(friendsOf.get(b) ?? []), accountName.get(a)!]);
  }
  const pokemon = (p: OwnedPokemon) => ({ ...p });
  const tagName = new Map(tags.map((t) => [t._id.toString(), t.name]));
  // Each pinned note's board (by index; a missing board is the first, as Home shows it) and its
  // place among that board's pins.
  const boardIndex = new Map(boards.map((b, i) => [b._id.toString(), i]));
  const pinOf = new Map<string, { board: number; order: number }>();
  if (boards.length) {
    const pinned = notes.flatMap((n) =>
      n.pin && !n.done
        ? [
            {
              id: n._id.toString(),
              board: boardIndex.get(n.pin.boardId.toString()) ?? 0,
              position: n.pin.position,
            },
          ]
        : [],
    );
    const counts = new Map<number, number>();
    for (const p of sortByPosition(pinned)) {
      const order = counts.get(p.board) ?? 0;
      counts.set(p.board, order + 1);
      pinOf.set(p.id, { board: p.board, order });
    }
  }

  return {
    format: EXPORT_FORMAT,
    version: EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    groups: groups.map((g) => ({
      name: g.name,
      tags: g.tags,
      favorite: g.favorite,
      color: g.color,
    })),
    noteTags: tags.map((t) => ({ name: t.name, color: t.color })),
    wishlistColumns: sortedColumns.map((c) => ({
      pokemon: pokemon(c.pokemon),
      count: c.count,
      label: c.label ?? "",
      note: c.note ?? "",
      tags: (c.tagIds ?? []).flatMap((id) => wishlistTagName.get(id.toString()) ?? []),
    })),
    wishlistTags: wishlistTags.map((t) => ({ name: t.name, color: t.color })),
    workingOnBoards: boards.map((b) => ({
      name: b.name,
      tags: (b.tagIds ?? []).flatMap((id) => tagName.get(id.toString()) ?? []),
      tabs: [...(b.tabs ?? [])],
      accounts: (b.accountIds ?? []).flatMap((id) => accountName.get(id.toString()) ?? []),
      highOnly: b.highOnly ?? false,
    })),
    medalDefinitions: defs.map((d) => ({
      key: d.key,
      custom: d.custom,
      name: d.name,
      description: d.description,
      targets: [...d.targets],
    })),
    accounts: accounts.map((a) => {
      const id = a._id.toString();
      const unown = unownOf.get(id);
      return {
        name: a.name,
        team: a.team,
        level: a.level,
        friendCode: a.friendCode,
        referralCode: a.referralCode,
        raidPasses: a.raidPasses,
        remoteRaidPasses: a.remoteRaidPasses,
        maxParticles: a.maxParticles,
        coins: a.coins ?? 0,
        rareCandy: a.rareCandy ?? 0,
        rareCandyXl: a.rareCandyXl ?? 0,
        raidPassesUpdatedAt: iso(a.raidPassesUpdatedAt),
        remoteRaidPassesUpdatedAt: iso(a.remoteRaidPassesUpdatedAt),
        maxParticlesUpdatedAt: iso(a.maxParticlesUpdatedAt),
        coinsUpdatedAt: iso(a.coinsUpdatedAt),
        medalsUpdatedAt: iso(a.medalsUpdatedAt),
        rareCandyUpdatedAt: iso(a.rareCandyUpdatedAt),
        rareCandyXlUpdatedAt: iso(a.rareCandyXlUpdatedAt),
        bulk: a.bulk ?? false,
        favorite: a.favorite ?? false,
        main: a.main ?? false,
        group: a.groupId ? (groupName.get(a.groupId.toString()) ?? null) : null,
        notes: (notesOf.get(id) ?? []).map((n) => ({
          tab: n.tab,
          text: n.text,
          priority: n.priority,
          tags: tagsOfNote(n, tags).map((t) => t.name),
          dueAt: iso(n.dueAt),
          done: n.done,
          ownedPokemonId: n.ownedPokemonId,
          subTab: n.subTab ?? null,
          pin: pinOf.get(n._id.toString()) ?? null,
          createdAt: iso(n.createdAt),
        })),
        battleParties: (partiesOf.get(id) ?? []).map((p) => ({
          type: p.type,
          members: p.members.map(pokemon),
          rating: p.rating,
        })),
        outbox: (fodderOf.get(id) ?? []).map((f) => ({
          pokemon: pokemon(f.pokemon),
          quantity: f.quantity,
          note: f.note,
          bulk: f.bulk ?? false,
        })),
        gyms: (gymsOf.get(id) ?? []).map((g) => ({
          latitude: g.latitude,
          longitude: g.longitude,
          name: g.name,
          addedAt: iso(g.addedAt)!,
        })),
        unown: unown
          ? Object.fromEntries(UNOWN_VARIANTS.map((v) => [v, [...(unown[v] ?? [])]]))
          : null,
        medals: (progressOf.get(id) ?? []).map((m) => ({
          key: m.medalKey,
          progress: m.progress,
          tier: m.tier ?? null,
          updatedAt: iso(m.updatedAt),
        })),
        wishlist: (marksOf.get(id) ?? []).flatMap((m) => {
          const column = columnIndex.get(m.columnId.toString());
          return column === undefined ? [] : [{ column, slots: [...m.slots] }];
        }),
        raidedBosses: (raidedOf.get(id) ?? []).map((r) => ({ key: r.key, name: r.name })),
        luckyFriends: friendsOf.get(id) ?? [],
      };
    }),
  };
}

/** What an import adds (or, previewed, would add). */
export type ImportSummary = {
  /** Names of the accounts added, in the file's order. */
  accounts: string[];
  /** Names left out because the owner already has them (ignoring case), or the file repeats them. */
  skipped: string[];
  newGroups: string[];
  newTags: string[];
  newWishlistColumns: number;
  /** Currently Working On boards added (the file's boards the owner has no board named like). */
  newBoards: string[];
  /** Medals of the owner's own added. */
  newMedals: number;
  /** Built-in medals given the file's targets (only where the owner hadn't changed them). */
  changedMedals: number;
  /** Things in the file that were left out, and why. */
  warnings: string[];
};

/** A Wishlist column's Pokémon as stored: no details, no id, or null if its tags don't fit. */
function wishPokemon(p: OwnedPokemon): OwnedPokemon | null {
  const allowed = WISHLIST_FLAGS as readonly string[];
  if (OWNED_POKEMON_FLAGS.some((f) => p[f] && !allowed.includes(f))) return null;
  return { ...p, ...NO_DETAILS, id: null };
}

const fodderKey = (pokemon: OwnedPokemon, bulk: boolean) =>
  bulk ? `bulk|${ownedKey(pokemon)}` : ownedKey(pokemon);

/**
 * Works out (and, with `apply`, saves) an import of `file` for the owner, who already has
 * `existing` (in General order) and `existingTags`. Saving goes in order (owner-level things,
 * then accounts, then their data); if anything fails, what was added is removed again.
 */
export async function importAccounts({
  ownerId,
  file,
  existing,
  existingTags,
  existingBoards,
  lastPosition,
  apply,
  removeAccounts,
}: {
  ownerId: Types.ObjectId;
  file: AccountExport;
  existing: GoAccountDoc[];
  existingTags: NoteTagDoc[];
  /** The owner's Currently Working On boards, in order (at least the first one, seeded). */
  existingBoards: WorkingOnBoardDoc[];
  /** The last existing account's General position (null when there are none). */
  lastPosition: string | null;
  apply: boolean;
  /** Deletes accounts and everything that belongs to them (schema.ts's deleteAccountsAndData). */
  removeAccounts: (ids: Types.ObjectId[]) => Promise<void>;
}): Promise<ImportSummary> {
  const warnings: string[] = [];
  const warn = (message: string) => {
    if (!warnings.includes(message)) warnings.push(message);
  };

  // Accounts: only names the owner doesn't have yet (and the first of any repeat in the file).
  const taken = new Set(existing.map((a) => accountNameKey(a.name)));
  const adding: ExportedAccount[] = [];
  const skipped: string[] = [];
  for (const account of file.accounts) {
    const key = accountNameKey(account.name);
    if (taken.has(key)) skipped.push(account.name);
    else {
      taken.add(key);
      adding.push(account);
    }
  }

  // Groups they're in, by name.
  const [groups, columns, defs, wishlistTags] = await Promise.all([
    AccountGroupModel.find({ ownerId }).lean<AccountGroupDoc[]>(),
    WishlistColumnModel.find({ ownerId }).lean<WishlistColumnDoc[]>(),
    MedalDefinitionModel.find({ ownerId }).lean<MedalDefinitionDoc[]>(),
    WishlistTagModel.find({ ownerId }).lean<WishlistTagDoc[]>(),
  ]);
  const groupIds = new Map(groups.map((g) => [g.nameKey, g._id]));
  const fileGroups = new Map(file.groups.map((g) => [g.name.toLowerCase(), g]));
  const newGroups = new Map<
    string,
    { name: string; tags: string[]; favorite: boolean; color: AccountGroupDoc["color"] }
  >();
  for (const a of adding) {
    if (!a.group) continue;
    const key = a.group.toLowerCase();
    if (groupIds.has(key) || newGroups.has(key)) continue;
    const from = fileGroups.get(key);
    newGroups.set(key, {
      name: a.group,
      tags: from?.tags ?? [],
      favorite: from?.favorite ?? false,
      color: from?.color ?? null,
    });
  }

  // Note tags their notes use, by name, while there's room.
  const tagIds = new Map(existingTags.map((t) => [t.nameKey, t._id]));
  const fileTags = new Map(file.noteTags.map((t) => [t.name.toLowerCase(), t]));
  const newTags = new Map<string, { name: string; color: string }>();
  for (const a of adding) {
    for (const note of a.notes) {
      for (const name of note.tags) {
        const key = name.toLowerCase();
        if (tagIds.has(key) || newTags.has(key)) continue;
        if (existingTags.length + newTags.size >= NOTE_TAG_LIMIT) {
          warn(`Some note tags were left off: you can have up to ${NOTE_TAG_LIMIT} tags`);
          continue;
        }
        newTags.set(key, { name, color: fileTags.get(key)?.color ?? DEFAULT_TAG_COLOR });
      }
    }
  }

  // Currently Working On boards, by name: the owner's own where a name matches (its filter kept),
  // the rest added while there's room, with the tags their filters use.
  const boardIds = new Map<string, Types.ObjectId>();
  for (const b of existingBoards) {
    if (!boardIds.has(b.name.toLowerCase())) boardIds.set(b.name.toLowerCase(), b._id);
  }
  type FileBoard = AccountExport["workingOnBoards"][number];
  const newBoards: { _id: Types.ObjectId; board: FileBoard }[] = [];
  const boardAt = new Map<number, Types.ObjectId>();
  for (const [i, board] of (adding.length ? file.workingOnBoards : []).entries()) {
    const key = board.name.toLowerCase();
    const mine = boardIds.get(key);
    if (mine) boardAt.set(i, mine);
    else if (existingBoards.length + newBoards.length >= WORKING_ON_BOARD_LIMIT) {
      warn(
        `Some boards were left out: you can have up to ${WORKING_ON_BOARD_LIMIT} on Currently ` +
          "Working On (their pinned notes go on your first board)",
      );
    } else {
      const _id = new Types.ObjectId();
      boardIds.set(key, _id);
      newBoards.push({ _id, board });
      boardAt.set(i, _id);
    }
  }
  for (const { board } of newBoards) {
    for (const name of board.tags) {
      const key = name.toLowerCase();
      if (tagIds.has(key) || newTags.has(key)) continue;
      if (existingTags.length + newTags.size >= NOTE_TAG_LIMIT) {
        warn(`Some note tags were left off: you can have up to ${NOTE_TAG_LIMIT} tags`);
        continue;
      }
      newTags.set(key, { name, color: fileTags.get(key)?.color ?? DEFAULT_TAG_COLOR });
    }
  }

  // Pinned open notes, per board in the file's order, to go after the board's own pins.
  const firstBoard = existingBoards[0]?._id;
  const pinsOn = new Map<string, { boardId: Types.ObjectId; note: string; order: number }[]>();
  for (const [ai, a] of adding.entries()) {
    for (const [ni, n] of a.notes.entries()) {
      if (!n.pin || n.done) continue;
      if (n.pin.board >= file.workingOnBoards.length) {
        warn("Some notes were left unpinned: their board isn't in the file");
        continue;
      }
      const boardId = boardAt.get(n.pin.board) ?? firstBoard;
      if (!boardId) continue;
      const list = pinsOn.get(boardId.toString()) ?? [];
      list.push({ boardId, note: `${ai}:${ni}`, order: n.pin.order });
      pinsOn.set(boardId.toString(), list);
    }
  }

  // Wishlist columns their boxes are in, by Pokémon-with-tags, while there's room.
  const columnIds = new Map(columns.map((c) => [c.key, c._id]));
  const newColumns = new Map<
    string,
    { pokemon: OwnedPokemon; count: number; label?: string; note?: string; tags: string[] }
  >();
  const columnKeyAt = new Map<number, string | null>();
  for (const a of adding) {
    for (const mark of a.wishlist) {
      if (columnKeyAt.has(mark.column)) continue;
      const from = file.wishlistColumns[mark.column];
      const pokemon = from ? wishPokemon(from.pokemon) : null;
      if (!from || !pokemon) {
        warn("Some Wishlist boxes were left out: their column isn't in the file");
        columnKeyAt.set(mark.column, null);
        continue;
      }
      const key = ownedKey(pokemon);
      if (!columnIds.has(key) && !newColumns.has(key)) {
        if (columns.length + newColumns.size >= COLUMN_LIMIT) {
          warn(`Some Wishlist columns were left out: you can have up to ${COLUMN_LIMIT}`);
          columnKeyAt.set(mark.column, null);
          continue;
        }
        newColumns.set(key, {
          pokemon,
          count: from.count,
          ...(from.label ? { label: from.label } : {}),
          ...(from.note ? { note: from.note } : {}),
          tags: from.tags,
        });
      }
      columnKeyAt.set(mark.column, key);
    }
  }

  // Column tags the new columns have, by name, while there's room.
  const wishlistTagIds = new Map(wishlistTags.map((t) => [t.nameKey, t._id]));
  const fileWishlistTags = new Map(file.wishlistTags.map((t) => [t.name.toLowerCase(), t]));
  const newWishlistTags = new Map<string, { name: string; color: string }>();
  for (const column of newColumns.values()) {
    for (const name of column.tags) {
      const key = name.toLowerCase();
      if (wishlistTagIds.has(key) || newWishlistTags.has(key)) continue;
      if (wishlistTags.length + newWishlistTags.size >= WISHLIST_TAG_LIMIT) {
        warn(`Some column tags were left out: you can have up to ${WISHLIST_TAG_LIMIT}`);
        continue;
      }
      newWishlistTags.set(key, {
        name,
        color: fileWishlistTags.get(key)?.color ?? DEFAULT_TAG_COLOR,
      });
    }
  }

  // Medals their progress is on: built-in ones by key, the owner's own by name.
  const changed = new Set(defs.filter((d) => !d.custom).map((d) => d.key));
  const ownByName = new Map(defs.filter((d) => d.custom).map((d) => [d.name.toLowerCase(), d.key]));
  const ownCount = defs.filter((d) => d.custom).length;
  const fileDefs = new Map(file.medalDefinitions.map((d) => [d.key, d]));
  const medalKeyFor = new Map<string, string | null>();
  const newMedals: { key: string; name: string; description: string; targets: number[] }[] = [];
  const changedMedals: { key: string; targets: number[] }[] = [];
  for (const a of adding) {
    for (const m of a.medals) {
      if (medalKeyFor.has(m.key)) continue;
      const def = fileDefs.get(m.key);
      if (BUILT_IN_KEYS.has(m.key)) {
        medalKeyFor.set(m.key, m.key);
        if (def && !def.custom && !changed.has(m.key) && !isLegacyMedal(m.key)) {
          changed.add(m.key);
          changedMedals.push({ key: m.key, targets: def.targets });
        }
      } else if (def?.custom) {
        const mine = ownByName.get(def.name.toLowerCase());
        if (mine) medalKeyFor.set(m.key, mine);
        else if (ownCount + newMedals.length >= CUSTOM_MEDAL_LIMIT) {
          warn(`Some medals were left out: you can have up to ${CUSTOM_MEDAL_LIMIT} of your own`);
          medalKeyFor.set(m.key, null);
        } else {
          const key = `MY_${new Types.ObjectId().toString()}`;
          ownByName.set(def.name.toLowerCase(), key);
          newMedals.push({
            key,
            name: def.name,
            description: def.description,
            targets: def.targets,
          });
          medalKeyFor.set(m.key, key);
        }
      } else {
        warn("Some medal progress was left out: its medal isn't in the file");
        medalKeyFor.set(m.key, null);
      }
    }
  }

  // Trade entries that can't be traded (Shadow, Mega) are left out.
  const tradeable = (p: OwnedPokemon) => OWNED_POKEMON_FLAGS.every((f) => !p[f] || isTradeFlag(f));
  if (adding.some((a) => a.outbox.some((o) => !tradeable(o.pokemon)))) {
    warn("Some Outbox Pokémon were left out: Shadow and Mega Pokémon can't be traded");
  }

  const summary: ImportSummary = {
    accounts: adding.map((a) => a.name),
    skipped,
    newGroups: [...newGroups.values()].map((g) => g.name),
    newTags: [...newTags.values()].map((t) => t.name),
    newWishlistColumns: newColumns.size,
    newBoards: newBoards.map((b) => b.board.name),
    newMedals: newMedals.length,
    changedMedals: changedMedals.length,
    warnings,
  };
  if (!apply || adding.length === 0) return summary;

  // Saving. Everything added is remembered, to take it away again if a step fails.
  const created = {
    groups: [] as Types.ObjectId[],
    tags: [] as Types.ObjectId[],
    columns: [] as Types.ObjectId[],
    wishlistTags: [] as Types.ObjectId[],
    medals: [] as string[],
    changedMedals: [] as string[],
    accounts: [] as Types.ObjectId[],
    boards: [] as Types.ObjectId[],
  };
  try {
    if (newGroups.size) {
      const docs = await AccountGroupModel.insertMany(
        [...newGroups.entries()].map(([nameKey, g]) => ({ ...g, nameKey, ownerId })),
      );
      for (const d of docs) {
        created.groups.push(d._id);
        groupIds.set(d.nameKey, d._id);
      }
    }
    if (newTags.size) {
      const docs = await NoteTagModel.insertMany(
        [...newTags.entries()].map(([nameKey, t]) => ({ ...t, nameKey, ownerId })),
      );
      for (const d of docs) {
        created.tags.push(d._id);
        tagIds.set(d.nameKey, d._id);
      }
    }
    if (newWishlistTags.size) {
      const docs = await WishlistTagModel.insertMany(
        [...newWishlistTags.entries()].map(([nameKey, t]) => ({ ...t, nameKey, ownerId })),
      );
      for (const d of docs) {
        created.wishlistTags.push(d._id);
        wishlistTagIds.set(d.nameKey, d._id);
      }
    }
    if (newColumns.size) {
      const last = sortByPosition(columns).at(-1)?.position ?? null;
      const positions = positionsAfter(last, newColumns.size);
      const docs = await WishlistColumnModel.insertMany(
        [...newColumns.entries()].map(([key, { tags, ...c }], i) => ({
          ...c,
          tagIds: [...new Set(tags.flatMap((t) => wishlistTagIds.get(t.toLowerCase()) ?? []))],
          key,
          position: positions[i],
          ownerId,
        })),
      );
      for (const d of docs) {
        created.columns.push(d._id);
        columnIds.set(d.key, d._id);
      }
    }
    if (newMedals.length) {
      await MedalDefinitionModel.insertMany(
        newMedals.map((m) => ({ ...m, custom: true, ownerId })),
      );
      created.medals.push(...newMedals.map((m) => m.key));
    }
    if (changedMedals.length) {
      await MedalDefinitionModel.insertMany(
        changedMedals.map((m) => ({ ...m, custom: false, name: "", description: "", ownerId })),
      );
      created.changedMedals.push(...changedMedals.map((m) => m.key));
    }

    // The accounts, at the end of the General order. One main at most.
    const positions = positionsAfter(lastPosition, adding.length);
    let hasMain = existing.some((a) => a.main);
    const docs = await GoAccountModel.insertMany(
      adding.map((a, i) => {
        const main = a.main && !hasMain;
        if (main) hasMain = true;
        const fields = Object.fromEntries(
          ACCOUNT_FIELDS.map((f) => [f, a[f]]).filter(([, v]) => v !== undefined),
        );
        return {
          ...ACCOUNT_DEFAULTS,
          ...fields,
          main,
          favorite: (a.favorite ?? false) || a.main,
          groupId: a.group ? (groupIds.get(a.group.toLowerCase()) ?? null) : null,
          positions: { GENERAL: positions[i] },
          ownerId,
        };
      }),
    );
    created.accounts.push(...docs.map((d) => d._id));
    const idOf = new Map([
      ...existing.map((a) => [accountNameKey(a.name), a._id] as const),
      ...docs.map((d) => [accountNameKey(d.name), d._id] as const),
    ]);

    // The new boards, after the owner's own, their filters by the owner's tags and accounts.
    if (newBoards.length) {
      const ids = (values: (Types.ObjectId | undefined)[]) => [
        ...new Map(values.flatMap((v) => (v ? [[v.toString(), v] as const] : []))).values(),
      ];
      const boards: WorkingOnBoardDoc[] = newBoards.map(({ _id, board }) => ({
        _id,
        name: board.name,
        tagIds: ids(board.tags.map((t) => tagIds.get(t.toLowerCase()))),
        tabs: [...new Set(board.tabs)],
        accountIds: ids(board.accounts.map((n) => idOf.get(accountNameKey(n)))),
        highOnly: board.highOnly,
      }));
      await UserModel.updateOne(
        { _id: ownerId },
        { $push: { workingOnBoards: { $each: boards } } },
      );
      created.boards.push(...boards.map((b) => b._id));
    }
    // Each pinned note's place: after the board's own pins, in the file's order.
    const pinOf = new Map<string, { boardId: Types.ObjectId; position: string }>();
    for (const list of pinsOn.values()) {
      const boardId = list[0]!.boardId;
      const last = await NoteModel.findOne({ ownerId, "pin.boardId": boardId }, { pin: 1 })
        .sort({ "pin.position": -1 })
        .lean<NoteDoc>();
      const positions = positionsAfter(last?.pin?.position ?? null, list.length);
      list
        .map((p, i) => ({ ...p, i }))
        .sort((x, y) => x.order - y.order || x.i - y.i)
        .forEach((p, i) => pinOf.set(p.note, { boardId, position: positions[i]! }));
    }

    for (const [i, a] of adding.entries()) {
      const accountId = docs[i]!._id;
      const pinFor = (n: number) => pinOf.get(`${i}:${n}`) ?? null;
      // Each kept Pokémon gets a new id; its notes follow it.
      const newIds = new Map<string, string>();
      const renew = (p: OwnedPokemon): OwnedPokemon => {
        const id = randomUUID();
        if (p.id) newIds.set(p.id, id);
        return { ...p, id };
      };

      const parties = new Map<
        string,
        { type: string; members: OwnedPokemon[]; rating: string | null }
      >();
      for (const p of a.battleParties) {
        if (p.members.length || p.rating) {
          parties.set(p.type, { type: p.type, members: p.members.map(renew), rating: p.rating });
        }
      }
      const fodder = new Map<
        string,
        { pokemon: OwnedPokemon; quantity: number; note: string; bulk: boolean }
      >();
      for (const o of a.outbox) {
        if (!tradeable(o.pokemon)) continue;
        const key = fodderKey(o.pokemon, o.bulk);
        const same = fodder.get(key);
        if (same) same.quantity = Math.min(QUANTITY_MAX, same.quantity + o.quantity);
        else fodder.set(key, { ...o, pokemon: renew(o.pokemon) });
      }
      const gyms = new Map(a.gyms.map((g) => [gymKey(g.latitude, g.longitude), g]));
      const progress = new Map<
        string,
        { progress: number | null; tier: string | null; updatedAt: Date | null }
      >();
      for (const m of a.medals) {
        const medalKey = medalKeyFor.get(m.key);
        if (!medalKey) continue;
        let count = m.progress && m.progress > 0 ? m.progress : null;
        let tier = count ? null : m.tier;
        if (isLegacyMedal(medalKey)) {
          // Only a level from 41 to 50 (see legacyEntry); anything else is left out.
          count = legacyEntry({ progress: count })?.progress ?? null;
          tier = null;
        }
        if (count || tier)
          progress.set(medalKey, { progress: count, tier, updatedAt: m.updatedAt });
      }
      const marks = new Map<string, string[]>();
      for (const mark of a.wishlist) {
        const key = columnKeyAt.get(mark.column);
        if (!key) continue;
        // Kept whole even past the column's count (the page shows only that many), so nothing
        // is lost if the owner's column is shorter.
        const slots = trimSlots(mark.slots);
        if (slots.length) marks.set(key, slots);
      }
      const raidedBosses = new Map(a.raidedBosses.map((r) => [r.key, r.name]));
      const letters = a.unown
        ? Object.fromEntries(UNOWN_VARIANTS.map((v) => [v, sortLetters(a.unown?.[v] ?? [])]))
        : null;

      await Promise.all([
        a.notes.length &&
          NoteModel.insertMany(
            a.notes.map((n, ni) => ({
              ownerId,
              accountId,
              tab: n.tab as NoteTab,
              text: n.text,
              priority: n.priority,
              tagIds: [...new Set(n.tags.map((t) => tagIds.get(t.toLowerCase())?.toString()))]
                .filter((id): id is string => !!id)
                .map((id) => new Types.ObjectId(id)),
              dueAt: n.dueAt,
              done: n.done,
              ownedPokemonId: n.ownedPokemonId ? (newIds.get(n.ownedPokemonId) ?? null) : null,
              subTab: n.subTab && isNoteSubTab(n.tab as NoteTab, n.subTab) ? n.subTab : null,
              pin: pinFor(ni),
              ...(n.createdAt ? { createdAt: n.createdAt } : {}),
            })),
          ),
        parties.size &&
          BattlePartyModel.insertMany(
            [...parties.values()].map((p) => ({ ...p, ownerId, accountId })),
          ),
        fodder.size &&
          TradeFodderModel.insertMany(
            // In the file's order.
            [...fodder.entries()].map(([key, f], position) => ({
              ...f,
              key,
              ownerId,
              accountId,
              position,
            })),
          ),
        gyms.size &&
          GymModel.insertMany(
            [...gyms.entries()].map(([key, g]) => ({ ...g, key, ownerId, accountId })),
          ),
        letters &&
          UNOWN_VARIANTS.some((v) => letters[v]!.length) &&
          UnownModel.create({ ...letters, ownerId, accountId }),
        progress.size &&
          MedalProgressModel.insertMany(
            [...progress.entries()].map(([medalKey, { updatedAt, ...p }]) => ({
              ...p,
              // Keep when it was last saved; the time it's imported otherwise.
              ...(updatedAt ? { createdAt: updatedAt, updatedAt } : {}),
              medalKey,
              ownerId,
              accountId,
            })),
          ),
        raidedBosses.size &&
          RaidedBossModel.insertMany(
            [...raidedBosses].map(([key, name]) => ({ key, name, ownerId, accountId })),
          ),
        marks.size &&
          WishlistMarkModel.insertMany(
            [...marks.entries()].map(([key, slots]) => ({
              columnId: columnIds.get(key),
              slots,
              ownerId,
              accountId,
            })),
          ),
      ]);
    }

    // Lucky friends, by name, among all the owner's accounts.
    const pairs = new Map<string, Types.ObjectId[]>();
    for (const [i, a] of adding.entries()) {
      for (const friend of a.luckyFriends) {
        const other = idOf.get(accountNameKey(friend));
        const self = docs[i]!._id;
        if (!other || other.equals(self)) continue;
        const pair = [self, other].sort((x, y) => x.toString().localeCompare(y.toString()));
        pairs.set(pair.map(String).join(":"), pair);
      }
    }
    for (const [pairKey, accountIds] of pairs) {
      await LuckyPairModel.updateOne(
        { ownerId, pairKey },
        { $setOnInsert: { ownerId, pairKey, accountIds } },
        { upsert: true },
      );
    }
  } catch (err) {
    await removeAccounts(created.accounts).catch(() => {});
    await Promise.all([
      UserModel.updateOne(
        { _id: ownerId },
        { $pull: { workingOnBoards: { _id: { $in: created.boards } } } },
      ),
      AccountGroupModel.deleteMany({ _id: { $in: created.groups } }),
      NoteTagModel.deleteMany({ _id: { $in: created.tags } }),
      WishlistColumnModel.deleteMany({ _id: { $in: created.columns } }),
      WishlistTagModel.deleteMany({ _id: { $in: created.wishlistTags } }),
      MedalDefinitionModel.deleteMany({
        ownerId,
        key: { $in: [...created.medals, ...created.changedMedals] },
      }),
    ]).catch(() => {});
    throw err;
  }
  return summary;
}
