import SchemaBuilder from "@pothos/core";
import { lexicographicSortSchema } from "graphql";
import { Types } from "mongoose";
import { z } from "zod";
import {
  BATTLE_RATINGS,
  battlePartySchema,
  PARTY_TYPES,
  ratingOf,
  type PartyType,
} from "../../lib/battle";
import {
  ACCOUNT_DEFAULTS,
  ACCOUNT_LIMIT,
  accountNameKey,
  accountPatchSchema,
  bulkAccountsSchema,
  bulkNames,
  newAccountSchema,
  TRACKED_COUNTS,
  updatedAtKey,
  type UpdatedAtKey,
} from "../../lib/accounts";
import {
  compareNotes,
  dueAtSchema,
  hexColorSchema,
  isNoteSubTab,
  NOTE_LIMIT,
  NOTE_PRIORITIES,
  NOTE_TABS,
  NOTE_TAG_LIMIT,
  noteTagNameSchema,
  noteTextSchema,
  tagTextColor,
  type NotePriority,
  type NoteTab,
} from "../../lib/notes";
import { HOME_SECTIONS, homeSettingsSchema } from "../../lib/home";
import { boardInputSchema, DEFAULT_BOARD_NAME, WORKING_ON_BOARD_LIMIT } from "../../lib/working-on";
import {
  FLAG_LABELS,
  NO_DETAILS,
  hasBackground,
  OWNED_POKEMON_FLAGS,
  ownedKey,
  ownedPokemonSchema,
  type OwnedPokemon,
} from "../../lib/owned-pokemon";
import { pokemonImage } from "../../lib/game-images";
import { costumeChoices, moveName, searchPokemon, type PokemonEntry } from "../../lib/pokemon";
import { POKEMON_TYPES } from "../../lib/pokemon-types";
import {
  GROUP_COLORS,
  GROUP_LIMIT,
  groupPatchSchema,
  newGroupSchema,
  sortGroups,
} from "../../lib/groups";
import {
  initialPositions,
  insertIndex,
  planInsert,
  planInsertMany,
  positionsAfter,
  sortByPosition,
} from "../../lib/position";
import { TEAMS } from "../../lib/teams";
import {
  BUILT_IN_KEYS,
  BUILT_IN_MEDALS,
  CUSTOM_MEDAL_LIMIT,
  customMedalSchema,
  isLegacyMedal,
  legacyEntry,
  MEDAL_CATEGORIES,
  MEDAL_TIERS,
  progressSchema,
  targetsSchema,
  type Medal,
  type MedalTier,
} from "../../lib/medals";
import { checkOffEntry, raisesMedal } from "../../lib/check-off";
import {
  bossKeySchema,
  compareRaided,
  parseBossKey,
  RAID_KINDS,
  RAIDED_LIMIT,
} from "../../lib/raids";
import { sortLetters, unownLetterSchema, UNOWN_VARIANTS } from "../../lib/unown";
import { gymInputSchema, gymKey, GYMS_MAX } from "../../lib/gyms";
import {
  compareOutboxPosition,
  DATA_FILTERS,
  isTradeFlag,
  joinTradeNotes,
  OUTBOX_ENTRY_LIMIT,
  QUANTITY_MAX,
  quantitySchema,
  TRADE_NOTE_MAX,
  tradeNoteSchema,
} from "../../lib/trade";
import {
  COLUMN_LIMIT,
  columnCountSchema,
  columnLabelSchema,
  columnNoteSchema,
  DEFAULT_WISHLIST_SPECIES,
  filterChipsSchema,
  mergePageOrder,
  slotsOf,
  trimSlots,
  WISH_STATES,
  WISHLIST_FILTER_KINDS,
  WISHLIST_FLAGS,
  WISHLIST_PAGE_LIMIT,
  WISHLIST_TAG_LIMIT,
  wishlistPageNameSchema,
} from "../../lib/wishlist";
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
  WishlistPageModel,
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
  type TradeFodderDoc,
  type UnownDoc,
  type UserDoc,
  type WishlistColumnDoc,
  type WishlistFilterChipDoc,
  type WishlistMarkDoc,
  type WishlistPageDoc,
  type WishlistTagDoc,
  type WorkingOnBoardDoc,
} from "../db/models";
import { pokemonIndex, PokemonDataUnavailable } from "../pokemon";
import { RaidDataUnavailable, raidFeed } from "../raids";
import {
  bossByKey,
  currentBosses,
  currentKey,
  pokemonLookup,
  raidKindsOf,
  type Boss,
  type PokemonLookup,
} from "../raids/bosses";
import type { Context } from "./context";
import { noteTagsOf, tagsOfNote } from "./note-tags";
import { buildExport, importAccounts, type ImportSummary } from "./account-transfer";
import { IMPORT_BYTES_MAX, readAccountExport } from "../../lib/account-transfer";
import {
  badInput,
  notFound,
  objectId,
  parse,
  pokemonUnavailable,
  raidsUnavailable,
  unauthenticated,
} from "./errors";

// The whole GraphQL API. Everything belongs to one user: every resolver starts from the caller's
// id, and anything that isn't theirs is reported as NOT_FOUND (never FORBIDDEN), so ids don't
// leak. Mutations that change a list return its parent with the new list (createAccount returns
// the user with `accounts`), so Apollo updates itself without manual cache writes.
//
// The builder is created inside buildSchema(): a module-level builder survives Next.js hot
// reloads while this module re-runs, and registering the same fields twice throws.

function requireUserId(ctx: Context): Types.ObjectId {
  if (!ctx.userId || !Types.ObjectId.isValid(ctx.userId)) throw unauthenticated();
  return new Types.ObjectId(ctx.userId);
}

/** The caller's account with this id, or NOT_FOUND. */
async function ownedAccount(ctx: Context, id: string): Promise<GoAccountDoc> {
  const ownerId = requireUserId(ctx);
  const account = await ctx.loaders.accountById.load(objectId(id, "Account").toString());
  if (!account || !account.ownerId.equals(ownerId)) throw notFound("Account");
  return account;
}

/**
 * The caller's accounts with these ids, without repeats, for a mutation on many at once: at least
 * one and at most DELETE_MANY_MAX. If any isn't theirs, it's NOT_FOUND for the whole list.
 */
async function ownedAccounts(ctx: Context, ids: readonly string[]): Promise<GoAccountDoc[]> {
  requireUserId(ctx);
  if (ids.length === 0) throw badInput("Pick an account");
  if (ids.length > DELETE_MANY_MAX) throw badInput("Too many accounts at once");
  const unique = [...new Set(ids.map((id) => objectId(id, "Account").toString()))];
  return Promise.all(unique.map((id) => ownedAccount(ctx, id)));
}

async function ownedNote(ctx: Context, id: string): Promise<NoteDoc> {
  const ownerId = requireUserId(ctx);
  const note = await NoteModel.findOne({ _id: objectId(id, "Note"), ownerId }).lean<NoteDoc>();
  if (!note) throw notFound("Note");
  return note;
}

/** The caller's tag with this id, or NOT_FOUND. */
async function ownedTag(ctx: Context, id: string): Promise<NoteTagDoc> {
  const ownerId = requireUserId(ctx);
  const tag = await NoteTagModel.findOne({ _id: objectId(id, "Tag"), ownerId }).lean<NoteTagDoc>();
  if (!tag) throw notFound("Tag");
  return tag;
}

/** Tag ids sent for a note, checked as the caller's (any other is NOT_FOUND), without repeats. */
async function ownedTagIds(ctx: Context, ids: readonly string[]): Promise<Types.ObjectId[]> {
  const ownerId = requireUserId(ctx);
  const mine = new Set(
    (await ctx.loaders.noteTagsByOwner.load(ownerId.toString())).map((t) => t._id.toString()),
  );
  const unique = [...new Set(ids.map((id) => objectId(id, "Tag").toString()))];
  if (unique.some((id) => !mine.has(id))) throw notFound("Tag");
  return unique.map((id) => new Types.ObjectId(id));
}

const duplicateTagName = (name: string) => badInput(`You already have a tag called "${name}"`);

/** Turns Mongo's duplicate-key error (the unique tag name index) into a friendly one. */
function rethrowDuplicateTag(name: string) {
  return (err: unknown): never => {
    if ((err as { code?: number }).code === 11000) throw duplicateTagName(name);
    throw err;
  };
}

async function me(ctx: Context): Promise<UserDoc> {
  const user = await UserModel.findById(requireUserId(ctx)).lean<UserDoc>();
  if (!user) throw unauthenticated();
  return user;
}

/**
 * The owner's Currently Working On boards, in order. The first time (none saved yet) they get one
 * board, DEFAULT_BOARD_NAME, so the pin button always has somewhere to put a note.
 */
async function boardsOf(ownerId: Types.ObjectId): Promise<WorkingOnBoardDoc[]> {
  const user = await UserModel.findById(ownerId, { workingOnBoards: 1 }).lean<UserDoc>();
  if (user?.workingOnBoards?.length) return user.workingOnBoards;
  const first = {
    _id: new Types.ObjectId(),
    name: DEFAULT_BOARD_NAME,
    tagIds: [],
    tabs: [],
    accountIds: [],
    highOnly: false,
  };
  // Only while there are still none, so two first visits at once make one board.
  await UserModel.updateOne(
    {
      _id: ownerId,
      $or: [{ workingOnBoards: { $exists: false } }, { workingOnBoards: { $size: 0 } }],
    },
    { $set: { workingOnBoards: [first] } },
  );
  const seeded = await UserModel.findById(ownerId, { workingOnBoards: 1 }).lean<UserDoc>();
  return seeded?.workingOnBoards ?? [];
}

/** The caller's board with this id, among `boards`, or NOT_FOUND. */
function ownedBoard(boards: readonly WorkingOnBoardDoc[], id: string): WorkingOnBoardDoc {
  const boardId = objectId(id, "Board");
  const board = boards.find((b) => b._id.equals(boardId));
  if (!board) throw notFound("Board");
  return board;
}

/** Account ids sent for a board's filter, checked as the caller's (any other is NOT_FOUND). */
async function ownedAccountIds(ctx: Context, ids: readonly string[]): Promise<Types.ObjectId[]> {
  const ownerId = requireUserId(ctx);
  const wanted = [...new Set(ids.map((id) => objectId(id, "Account").toString()))].map(
    (id) => new Types.ObjectId(id),
  );
  if (wanted.length === 0) return [];
  const found = await GoAccountModel.countDocuments({ _id: { $in: wanted }, ownerId });
  if (found !== wanted.length) throw notFound("Account");
  return wanted;
}

/** A board's fields from WorkingOnBoardInput, ids checked as the caller's. */
async function boardFields(ctx: Context, input: Record<string, unknown>) {
  const board = parse(boardInputSchema, input);
  return {
    name: board.name,
    tagIds: await ownedTagIds(ctx, board.tagIds),
    tabs: board.tabs,
    accountIds: await ownedAccountIds(ctx, board.accountIds),
    highOnly: board.highOnly,
  };
}

/** The open notes pinned to a board, in their order there (leaving out `except`). */
async function pinnedOn(
  ownerId: Types.ObjectId,
  boardId: Types.ObjectId,
  except?: Types.ObjectId,
): Promise<{ id: string; position: string }[]> {
  const notes = await NoteModel.find(
    { ownerId, "pin.boardId": boardId, ...(except ? { _id: { $ne: except } } : {}) },
    { pin: 1 },
  ).lean<NoteDoc[]>();
  return sortByPosition(notes.map((n) => ({ id: n._id.toString(), position: n.pin!.position })));
}

/**
 * The owner's accounts in their General order. Sorted here by `positionOn`, not by MongoDB on
 * `positions.GENERAL`: accounts saved before per-tab order only have the old flat `position`,
 * which MongoDB would sort first (as missing), whatever order they were dragged into.
 */
const accountsOf = async (ownerId: Types.ObjectId) =>
  byPositionOn(await GoAccountModel.find({ ownerId }).lean<GoAccountDoc[]>(), "GENERAL");

/**
 * Refuses an account name the owner already has on another account, ignoring case and extra
 * spaces: Import and Create Bulk Accounts treat those as the same account, so a backup with both
 * would quietly lose one.
 */
async function checkAccountNameFree(
  ownerId: Types.ObjectId,
  name: string,
  exceptId?: Types.ObjectId,
) {
  const key = accountNameKey(name);
  const others = await GoAccountModel.find({ ownerId }, { name: 1 }).lean<
    { _id: Types.ObjectId; name: string }[]
  >();
  if (others.some((a) => !exceptId?.equals(a._id) && accountNameKey(a.name) === key)) {
    throw badInput(`You already have an account called "${name}"`);
  }
}

/** Accounts sorted by their order on `tab` (plain code-unit comparison, like position keys). */
function byPositionOn(accounts: GoAccountDoc[], tab: NoteTab): GoAccountDoc[] {
  const key = new Map(accounts.map((a) => [a, positionOn(a, tab)]));
  return accounts.sort((x, y) => {
    const [a, b] = [key.get(x)!, key.get(y)!];
    return a < b ? -1 : a > b ? 1 : 0;
  });
}

/** `a`'s order on `tab`, falling back to its GENERAL order until it's been dragged on `tab`
 * itself. Legacy accounts from before per-tab order existed fall back once more, to their
 * old flat `position` (not in the current schema, but still in some stored documents). */
function positionOn(a: GoAccountDoc, tab: NoteTab): string {
  const legacy = (a as unknown as { position?: string }).position;
  return a.positions?.[tab] ?? a.positions?.GENERAL ?? legacy ?? "";
}

/** The caller's group with this id, or NOT_FOUND. */
async function ownedGroup(ctx: Context, id: string): Promise<AccountGroupDoc> {
  const ownerId = requireUserId(ctx);
  const group = await AccountGroupModel.findOne({
    _id: objectId(id, "Group"),
    ownerId,
  }).lean<AccountGroupDoc>();
  if (!group) throw notFound("Group");
  return group;
}

const groupsOf = async (ownerId: Types.ObjectId) =>
  sortGroups(await AccountGroupModel.find({ ownerId }).lean<AccountGroupDoc[]>());

const duplicateGroupName = () => badInput("A group with that name already exists");

/** Turns Mongo's duplicate-key error (the unique name index) into a friendly one. */
function rethrowDuplicate(err: unknown): never {
  if ((err as { code?: number }).code === 11000) throw duplicateGroupName();
  throw err;
}

/**
 * Checks an export file's text and previews (or, with `apply`, saves) its import for the caller.
 */
async function runImport(ctx: Context, data: string, apply: boolean): Promise<ImportSummary> {
  const ownerId = requireUserId(ctx);
  if (data.length > IMPORT_BYTES_MAX) throw badInput("That file is too big to import");
  const read = readAccountExport(data);
  if (!read.ok) throw badInput(read.problems.join("\n"));
  const user = await me(ctx);
  // Default tags and Wishlist columns first, so the import matches them rather than adding twice.
  const existingTags = await noteTagsOf(ownerId);
  await wishlistColumnsOf(ctx, user);
  const existing = await accountsOf(ownerId);
  const existingBoards = await boardsOf(ownerId);
  const last = existing.at(-1);
  const run = (save: boolean) =>
    importAccounts({
      ownerId,
      file: read.file,
      existing,
      existingTags,
      existingBoards,
      lastPosition: last ? positionOn(last, "GENERAL") : null,
      apply: save,
      removeAccounts: (ids) => deleteAccountsAndData(ctx, ids),
    });
  // What it would add must fit the owner's limits, checked before anything is saved.
  const preview = await run(false);
  const added = new Set(preview.accounts.map(accountNameKey));
  const accounts = read.file.accounts.filter((a) => added.has(accountNameKey(a.name)));
  await checkRoom(ownerId, {
    accounts: preview.accounts.length,
    groups: preview.newGroups.length,
    notes: accounts.reduce((n, a) => n + a.notes.length, 0),
    outbox: accounts.reduce((n, a) => n + a.outbox.length, 0),
  });
  return apply ? run(true) : preview;
}

/** What would be added; each is checked against the owner's limit (see `checkRoom`). */
type Adding = { accounts?: number; groups?: number; notes?: number; outbox?: number };

/**
 * Refuses (BAD_USER_INPUT) adding things that would take the owner past their limit:
 * ACCOUNT_LIMIT, GROUP_LIMIT, NOTE_LIMIT or OUTBOX_ENTRY_LIMIT. The limits keep one person from
 * filling the database; they're far above what anyone tracks by hand.
 */
async function checkRoom(ownerId: Types.ObjectId, adding: Adding) {
  const checks: [keyof Adding, () => Promise<number>, number, string][] = [
    ["accounts", () => GoAccountModel.countDocuments({ ownerId }), ACCOUNT_LIMIT, "accounts"],
    ["groups", () => AccountGroupModel.countDocuments({ ownerId }), GROUP_LIMIT, "groups"],
    ["notes", () => NoteModel.countDocuments({ ownerId }), NOTE_LIMIT, "notes"],
    [
      "outbox",
      () => TradeFodderModel.countDocuments({ ownerId }),
      OUTBOX_ENTRY_LIMIT,
      "Outbox entries",
    ],
  ];
  for (const [key, count, limit, what] of checks) {
    const n = adding[key] ?? 0;
    if (n > 0 && (await count()) + n > limit) {
      throw badInput(`You can have at most ${limit.toLocaleString("en")} ${what}`);
    }
  }
}

/** At most this many accounts in one mutation that takes a list of them (deleteAccounts, addGym…). */
const DELETE_MANY_MAX = 1000;

/** Delete accounts (already checked as the caller's) and every collection that belongs to them. */
async function deleteAccountsAndData(ctx: Context, ids: Types.ObjectId[]) {
  const accountId = { $in: ids };
  await NoteModel.deleteMany({ accountId });
  await LuckyPairModel.deleteMany({ accountIds: { $in: ids } });
  await BattlePartyModel.deleteMany({ accountId });
  await TradeFodderModel.deleteMany({ accountId });
  await GymModel.deleteMany({ accountId });
  await UnownModel.deleteMany({ accountId });
  await RaidedBossModel.deleteMany({ accountId });
  await MedalProgressModel.deleteMany({ accountId });
  await WishlistMarkModel.deleteMany({ accountId });
  await GoAccountModel.deleteMany({ _id: accountId });
  // Out of every Currently Working On board's filter.
  await UserModel.updateOne(
    { _id: requireUserId(ctx), "workingOnBoards.accountIds": { $in: ids } },
    { $pull: { "workingOnBoards.$[].accountIds": { $in: ids } } },
  );
  for (const id of ids) forget(ctx, id);
}

/**
 * Checks a new account's group choice (an existing group, `groupId`, or a new one named
 * `newGroupName`) before anything is saved, and returns the step that makes it: call it only
 * once the accounts will really be saved, so a refused or empty batch leaves no empty group.
 */
async function groupChoice(
  ctx: Context,
  groupId: string | null | undefined,
  newGroupName: string | null | undefined,
): Promise<() => Promise<AccountGroupDoc | null>> {
  const ownerId = requireUserId(ctx);
  if (groupId && newGroupName != null) {
    throw badInput("Pick a group or name a new one, not both");
  }
  const group = groupId ? await ownedGroup(ctx, groupId) : null;
  const groupName = newGroupName != null ? parse(newGroupSchema.shape.name, newGroupName) : null;
  if (
    groupName &&
    (await AccountGroupModel.exists({ ownerId, nameKey: groupName.toLowerCase() }))
  ) {
    throw duplicateGroupName();
  }
  if (groupName) await checkRoom(ownerId, { groups: 1 });
  return async () => {
    if (group) return group;
    if (!groupName) return null;
    const created = await AccountGroupModel.create({
      name: groupName,
      ownerId,
      nameKey: groupName.toLowerCase(),
    }).catch(rethrowDuplicate);
    return created.toObject() as AccountGroupDoc;
  };
}

/**
 * Put `ids` (in this order, side by side) between two others in the owner's order on `tab`:
 * `beforeId` is directly above the block, `afterId` directly below (neither: the end).
 */
async function moveBlock(
  ownerId: Types.ObjectId,
  ids: Types.ObjectId[],
  beforeId: string | null | undefined,
  afterId: string | null | undefined,
  tab: NoteTab,
) {
  const moving = new Set(ids.map(String));
  const siblings = (await accountsOf(ownerId))
    .filter((a) => !moving.has(a._id.toString()))
    .map((a) => ({ id: a._id.toString(), position: positionOn(a, tab) }))
    .sort((a, b) => (a.position < b.position ? -1 : a.position > b.position ? 1 : 0));
  const index = insertIndex(siblings, beforeId, afterId);
  if (index === -1) throw badInput("Can't move next to an account that isn't in the list");
  const plan = planInsertMany(siblings, index, ids.length);
  const field = `positions.${tab}`;
  await GoAccountModel.bulkWrite([
    ...plan.rebalance.map((r) => ({
      updateOne: { filter: { _id: r.id }, update: { $set: { [field]: r.position } } },
    })),
    ...ids.map((id, i) => ({
      updateOne: { filter: { _id: id }, update: { $set: { [field]: plan.positions[i] } } },
    })),
  ]);
}

/** Fresh copies after a write (the per-request loaders may hold the old ones). */
/**
 * A note's sub-tab and Pokémon, checked against its tab: the sub-tab must be one of the tab's
 * (NOTE_SUB_TABS), and only a Battle note on a party type can be on one Pokémon.
 */
function noteLocation(
  tab: NoteTab,
  subTab: string | null,
  ownedPokemonId: string | null,
): { subTab: string | null; ownedPokemonId: string | null } {
  if (subTab != null && !isNoteSubTab(tab, subTab)) throw badInput("Pick one of the tab's parts");
  if (ownedPokemonId == null) return { subTab, ownedPokemonId: null };
  if (tab !== "BATTLE" || subTab == null) {
    throw badInput("Only a note on a battle party can be on one Pokémon");
  }
  return { subTab, ownedPokemonId: parse(z.string().trim().min(1).max(100), ownedPokemonId) };
}

/**
 * The party Pokémon a note is about, and that party's type: in its sub-tab's party, or (for a
 * note saved before sub-tabs) whichever party holds it. Null when it's no longer in one.
 */
async function notePokemon(
  ctx: Context,
  note: NoteDoc,
): Promise<{ type: string; member: OwnedPokemon } | null> {
  if (!note.ownedPokemonId || note.tab !== "BATTLE") return null;
  const parties = await ctx.loaders.battlePartiesByAccount.load(note.accountId.toString());
  for (const party of parties) {
    if (note.subTab && party.type !== note.subTab) continue;
    const member = party.members.find((m) => m.id === note.ownedPokemonId);
    if (member) return { type: party.type, member };
  }
  return null;
}

function forget(ctx: Context, accountId: Types.ObjectId) {
  ctx.loaders.accountById.clear(accountId.toString());
  ctx.loaders.notesByAccount.clear(accountId.toString());
  ctx.loaders.battlePartiesByAccount.clear(accountId.toString());
  ctx.loaders.unownByAccount.clear(accountId.toString());
  ctx.loaders.raidedByAccount.clear(accountId.toString());
  ctx.loaders.medalProgressByAccount.clear(accountId.toString());
  ctx.loaders.wishlistByAccount.clear(accountId.toString());
}

/** A medal as the owner sees it: built-in (maybe with their targets) or their own. */
type OwnerMedal = Medal & { builtIn: boolean; defaultTargets: number[] | null };

/** Every medal for this owner: the built-in ones with their changes, then their own, oldest first. */
async function medalsOf(ownerId: Types.ObjectId): Promise<OwnerMedal[]> {
  const defs = await MedalDefinitionModel.find({ ownerId })
    .sort({ createdAt: 1 })
    .lean<MedalDefinitionDoc[]>();
  const changed = new Map(defs.filter((d) => !d.custom).map((d) => [d.key, d]));
  return [
    ...BUILT_IN_MEDALS.map((m) => ({
      ...m,
      targets: changed.get(m.key)?.targets ?? m.targets,
      builtIn: true,
      defaultTargets: changed.has(m.key) ? [...m.targets] : null,
    })),
    ...defs
      .filter((d) => d.custom)
      .map((d) => ({
        key: d.key,
        name: d.name,
        description: d.description,
        category: "CUSTOM" as const,
        targets: d.targets,
        builtIn: false,
        defaultTargets: null,
      })),
  ];
}

/** A date and time sent back to the server, which can't be later than now. */
const pastDateSchema = z.iso
  .datetime({ error: "Use an ISO date and time" })
  .transform((s) => new Date(Math.min(Date.parse(s), Date.now())));

/** The owner's medal with this key, or NOT_FOUND. */
async function ownedMedal(ownerId: Types.ObjectId, key: string): Promise<OwnerMedal> {
  const medal = (await medalsOf(ownerId)).find((m) => m.key === key);
  if (!medal) throw notFound("Medal");
  return medal;
}

/** The Pokémon list, as a GraphQL error the client can explain when it can't be loaded. */
async function pokemonList(ctx: Context): Promise<PokemonEntry[]> {
  requireUserId(ctx);
  try {
    return await pokemonIndex(ctx.runLater);
  } catch (err) {
    if (err instanceof PokemonDataUnavailable) throw pokemonUnavailable();
    throw err;
  }
}

/** Whether `from` and `to` are the same Pokémon, one in a costume (or two costumes): see costumeChoices. */
async function isCostumeSwap(ctx: Context, from: string, to: string): Promise<boolean> {
  return costumeChoices(await pokemonList(ctx), from).some((p) => p.id === to);
}

async function ownedFodder(ctx: Context, id: string): Promise<TradeFodderDoc> {
  const ownerId = requireUserId(ctx);
  const entry = await TradeFodderModel.findOne({
    _id: objectId(id, "Trade entry"),
    ownerId,
  }).lean<TradeFodderDoc>();
  if (!entry) throw notFound("Trade entry");
  return entry;
}

/** Trade entries in their accounts' own order: by `position`, the ones without it last. */
const inOutboxOrder = (oldestFirst: TradeFodderDoc[]) => oldestFirst.sort(compareOutboxPosition);

/** One page's trade entries (Outbox or Bulk), oldest first. */
const fodderOnPage = (filter: object, bulk: boolean) =>
  TradeFodderModel.find({ ...filter, bulk: bulk ? true : { $ne: true } })
    .sort({ createdAt: 1, _id: 1 })
    .lean<TradeFodderDoc[]>();

async function ownedGym(ctx: Context, id: string): Promise<GymDoc> {
  const ownerId = requireUserId(ctx);
  const gym = await GymModel.findOne({ _id: objectId(id, "Gym"), ownerId }).lean<GymDoc>();
  if (!gym) throw notFound("Gym");
  return gym;
}

/** GraphQL input → plain object without the fields that were left out (or sent as null). */
const given = (input: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(input).filter(([, v]) => v != null));

/** A Pokémon for Trade Fodder: valid, and only with tags a tradeable Pokémon can have. */
function tradePokemon(input: Record<string, unknown>): OwnedPokemon {
  const pokemon = parse(ownedPokemonSchema, given(input));
  const wrong = OWNED_POKEMON_FLAGS.filter((f) => pokemon[f] && !isTradeFlag(f));
  if (wrong.includes("shadow")) throw badInput("Shadow Pokémon can't be traded");
  if (wrong.length) throw badInput("Mega isn't a tag for trades");
  return pokemon;
}

/** An Outbox entry's key: the Pokémon with its tags (ownedKey), kept apart for the Bulk page. */
const fodderKey = (pokemon: OwnedPokemon, bulk: boolean) =>
  bulk ? `bulk|${ownedKey(pokemon)}` : ownedKey(pokemon);

/** A Wishlist column's Pokémon: valid, tags a wanted Pokémon can have, and no details. */
function wishPokemon(input: Record<string, unknown>): OwnedPokemon {
  const pokemon = parse(ownedPokemonSchema, given(input));
  const wrong = OWNED_POKEMON_FLAGS.filter(
    (f) => pokemon[f] && !(WISHLIST_FLAGS as readonly string[]).includes(f),
  );
  if (wrong.length)
    throw badInput(
      `${wrong.map((f) => FLAG_LABELS[f]).join(" and ")} ${wrong.length > 1 ? "aren't Wishlist tags" : "isn't a Wishlist tag"}`,
    );
  return { ...pokemon, ...NO_DETAILS, id: null };
}

async function ownedColumn(ctx: Context, id: string): Promise<WishlistColumnDoc> {
  const ownerId = requireUserId(ctx);
  const column = await WishlistColumnModel.findOne({
    _id: objectId(id, "Wishlist column"),
    ownerId,
  }).lean<WishlistColumnDoc>();
  if (!column) throw notFound("Wishlist column");
  return column;
}

const columnsOf = async (ownerId: Types.ObjectId) =>
  sortByPosition(await WishlistColumnModel.find({ ownerId }).lean<WishlistColumnDoc[]>());

const duplicateColumn = () => badInput("That Pokémon is already a column");

/** The owner's column tags, oldest first. */
const wishlistTagsOf = (ownerId: Types.ObjectId) =>
  WishlistTagModel.find({ ownerId }).sort({ createdAt: 1, _id: 1 }).lean<WishlistTagDoc[]>();

async function ownedWishlistTag(ctx: Context, id: string): Promise<WishlistTagDoc> {
  const ownerId = requireUserId(ctx);
  const tag = await WishlistTagModel.findOne({
    _id: objectId(id, "Column tag"),
    ownerId,
  }).lean<WishlistTagDoc>();
  if (!tag) throw notFound("Column tag");
  return tag;
}

/** The ids as the owner's column tags, each once; NOT_FOUND if one isn't theirs. */
async function ownedWishlistTagIds(
  ownerId: Types.ObjectId,
  ids: readonly (string | number)[],
): Promise<Types.ObjectId[]> {
  const unique = [...new Set(ids.map((id) => objectId(String(id), "Column tag").toString()))];
  if (unique.length === 0) return [];
  const found = await WishlistTagModel.countDocuments({ ownerId, _id: { $in: unique } });
  if (found !== unique.length) throw notFound("Column tag");
  return unique.map((id) => new Types.ObjectId(id));
}

const duplicateWishlistTag = (name: string) =>
  badInput(`You already have a column tag called "${name}"`);

/** The owner's Wishlist pages, by name. */
const wishlistPagesOf = async (ownerId: Types.ObjectId) =>
  (await WishlistPageModel.find({ ownerId }).lean<WishlistPageDoc[]>()).sort((a, b) =>
    a.name.localeCompare(b.name),
  );

async function ownedWishlistPage(ctx: Context, id: string): Promise<WishlistPageDoc> {
  const ownerId = requireUserId(ctx);
  const page = await WishlistPageModel.findOne({
    _id: objectId(id, "Wishlist page"),
    ownerId,
  }).lean<WishlistPageDoc>();
  if (!page) throw notFound("Wishlist page");
  return page;
}

const duplicatePageName = (name: string) =>
  badInput(`You already have a Wishlist page called "${name}"`);

/** Turns Mongo's duplicate-key error (a unique index) into `friendly`. */
const rethrowDuplicateAs =
  (friendly: () => Error) =>
  (err: unknown): never => {
    if ((err as { code?: number }).code === 11000) throw friendly();
    throw err;
  };

/**
 * A page's filter as stored: valid, each part once, column tags and columns the owner's (else
 * NOT_FOUND), flags ones a column can have.
 */
async function wishlistFilter(
  ownerId: Types.ObjectId,
  input: readonly { kind: string; value: string }[],
): Promise<WishlistFilterChipDoc[]> {
  const chips = parse(filterChipsSchema, input);
  const seen = new Set<string>();
  const unique = chips.filter((c) => {
    const key = `${c.kind}:${c.kind === "TEXT" ? c.value.toLowerCase() : c.value}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const flags: readonly string[] = [...WISHLIST_FLAGS, ...DATA_FILTERS];
  if (unique.some((c) => c.kind === "FLAG" && !flags.includes(c.value)))
    throw badInput("That isn't a tag a column can have");
  await ownedWishlistTagIds(
    ownerId,
    unique.filter((c) => c.kind === "TAG").map((c) => c.value),
  );
  const columnIds = [
    ...new Set(
      unique
        .filter((c) => c.kind === "COLUMN")
        .map((c) => objectId(c.value, "Wishlist column").toString()),
    ),
  ];
  if (
    columnIds.length &&
    (await WishlistColumnModel.countDocuments({ ownerId, _id: { $in: columnIds } })) !==
      columnIds.length
  )
    throw notFound("Wishlist column");
  return unique;
}

/** The optional column fields from add / update arguments: only those given ("" clears). */
async function columnExtras(
  ownerId: Types.ObjectId,
  args: {
    label?: string | null;
    note?: string | null;
    tagIds?: readonly (string | number)[] | null;
  },
) {
  const $set: Partial<Pick<WishlistColumnDoc, "label" | "note" | "tagIds">> = {};
  const $unset: Record<string, ""> = {};
  for (const [field, schema] of [
    ["label", columnLabelSchema],
    ["note", columnNoteSchema],
  ] as const) {
    const value = args[field];
    if (value == null) continue;
    const clean = parse(schema, value);
    if (clean) $set[field] = clean;
    else $unset[field] = "";
  }
  if (args.tagIds != null) $set.tagIds = await ownedWishlistTagIds(ownerId, args.tagIds);
  return { $set, $unset };
}

/**
 * The owner's Wishlist columns, in order. The first time, it adds the default ones (each
 * species' base form that the Pokémon data has); after that, deleting them all leaves none. If
 * the Pokémon data can't be loaded, it tries again next time.
 */
async function wishlistColumnsOf(ctx: Context, user: UserDoc): Promise<WishlistColumnDoc[]> {
  if (!user.wishlistSeeded) {
    let known: Set<string> | null = null;
    try {
      known = new Set((await pokemonList(ctx)).map((p) => p.id));
    } catch {
      // Seeded on a later load.
    }
    if (known) {
      const species = DEFAULT_WISHLIST_SPECIES.filter((id) => known.has(id));
      const existing = await columnsOf(user._id);
      const positions = positionsAfter(existing.at(-1)?.position ?? null, species.length);
      for (const [i, id] of species.entries()) {
        const pokemon = { ...ownedPokemonSchema.parse({ pokemonId: id }), ...NO_DETAILS };
        // Upserts, so two first loads at once can't add a column twice.
        await WishlistColumnModel.updateOne(
          { ownerId: user._id, key: ownedKey(pokemon) },
          { $setOnInsert: { pokemon, count: 1, position: positions[i] } },
          { upsert: true },
        ).catch((err: { code?: number }) => {
          if (err.code !== 11000) throw err;
        });
      }
      await UserModel.updateOne({ _id: user._id }, { $set: { wishlistSeeded: true } });
    }
  }
  return columnsOf(user._id);
}

const byIdCache = new WeakMap<PokemonEntry[], Map<string, PokemonEntry>>();

/**
 * The Pokémon with this id, or null when it's unknown or the list can't be loaded (an owned
 * Pokémon still shows by its id then, rather than failing the whole page).
 */
async function pokemonById(ctx: Context, id: string): Promise<PokemonEntry | null> {
  let list: PokemonEntry[];
  try {
    list = await pokemonList(ctx);
  } catch {
    return null;
  }
  let map = byIdCache.get(list);
  if (!map) byIdCache.set(list, (map = new Map(list.map((p) => [p.id, p]))));
  return map.get(id) ?? null;
}

/** The Pokémon list to look raid bosses up in; empty when Pokémon data can't be loaded. */
async function raidLookup(ctx: Context): Promise<PokemonLookup> {
  return pokemonLookup(await pokemonList(ctx).catch(() => NO_POKEMON));
}
const NO_POKEMON: PokemonEntry[] = [];

/** The bosses in raids now. RAID_DATA_UNAVAILABLE when there are none to show. */
async function currentRaids(ctx: Context) {
  // Without the Pokémon list, bosses would get other keys than the ones already checked.
  const lookup = pokemonLookup(await pokemonList(ctx));
  try {
    const { bosses, ...feed } = await raidFeed(ctx.runLater);
    return { ...feed, bosses: currentBosses(lookup, bosses) };
  } catch (err) {
    if (err instanceof RaidDataUnavailable) throw raidsUnavailable();
    throw err;
  }
}

/**
 * The raid boss with this key, if an account can have it checked: any Pokémon Celadon knows as a
 * kind it can be, or whatever is in raids now. BAD_USER_INPUT otherwise.
 */
async function raidBossFor(ctx: Context, key: string): Promise<Boss> {
  const lookup = pokemonLookup(await pokemonList(ctx));
  const { id, kind } = parseBossKey(currentKey(lookup, parse(bossKeySchema, key)))!;
  const entry = lookup.byId.get(id);
  if (entry && raidKindsOf(entry).includes(kind)) return bossByKey(lookup, key, "")!;
  const current = (await currentRaids(ctx).catch(() => null))?.bosses.find(
    (b) => b.boss.key === currentKey(lookup, key),
  );
  if (!current) throw badInput("Celadon doesn't know that raid boss");
  return current.boss;
}

/**
 * Check or uncheck a raid boss for accounts (already checked as the caller's). `changed` are the
 * accounts it made a difference to. If one has no room for another boss, nothing is saved.
 */
async function saveRaided(
  ctx: Context,
  accounts: readonly GoAccountDoc[],
  key: string,
  raided: boolean,
): Promise<{ boss: Boss; changed: GoAccountDoc[] }> {
  const lookup = await raidLookup(ctx);
  const wanted = currentKey(lookup, parse(bossKeySchema, key));
  const rows = await Promise.all(
    accounts.map(async (account) => {
      const saved = await ctx.loaders.raidedByAccount.load(account._id.toString());
      // One can be saved under its picture's name, from before its Pokémon was in the list.
      const same = saved.filter((d) => currentKey(lookup, d.key) === wanted);
      return { account, count: saved.length, same };
    }),
  );
  const same = rows.flatMap((r) => r.same);
  const changed = rows.filter((r) => r.same.length > 0 !== raided);
  let boss = same[0] ? bossByKey(lookup, same[0].key, same[0].name) : null;
  if (raided) {
    boss ??= await raidBossFor(ctx, key);
    if (changed.some((r) => r.count >= RAIDED_LIMIT)) {
      throw badInput(
        `You can check at most ${RAIDED_LIMIT.toLocaleString("en")} raid bosses per account`,
      );
    }
    const { key: bossKey, name } = boss;
    if (changed.length > 0) {
      await RaidedBossModel.bulkWrite(
        changed.map(({ account }) => ({
          updateOne: {
            filter: { accountId: account._id, key: bossKey },
            update: { $setOnInsert: { ownerId: account.ownerId, name } },
            upsert: true,
          },
        })),
        { ordered: false },
      ).catch((err: { code?: number }) => {
        // Checking it twice at once saves it once.
        if (err.code !== 11000) throw err;
      });
    }
  } else {
    boss ??= bossByKey(lookup, wanted, "")!;
    await RaidedBossModel.deleteMany({
      accountId: { $in: accounts.map((a) => a._id) },
      key: { $in: [wanted, ...same.map((d) => d.key)] },
    });
  }
  for (const a of accounts) forget(ctx, a._id);
  return { boss, changed: changed.map((r) => r.account) };
}

/** An account's medal entry before a check-off changed it, so Undo can put it back. */
type PreviousMedal = {
  accountId: string;
  progress: number | null;
  tier: MedalTier | null;
  updatedAt: Date | null;
  medalsUpdatedAt: Date | null;
};

function buildSchema() {
  const builder = new SchemaBuilder<{
    Context: Context;
    DefaultFieldNullability: false;
    Scalars: { ID: { Input: string; Output: string } };
  }>({ defaultFieldNullability: false });

  const TeamEnum = builder.enumType("Team", {
    description: "A Pokémon GO team, or NONE before one is picked.",
    values: TEAMS,
  });
  const NoteTabEnum = builder.enumType("NoteTab", {
    description: "The dashboard tab a note belongs to.",
    values: NOTE_TABS,
  });
  const NotePriorityEnum = builder.enumType("NotePriority", { values: NOTE_PRIORITIES });
  const HomeSectionEnum = builder.enumType("HomeSection", {
    description:
      "A section of Home: WORKING_ON (Currently Working On), DUE (overdue and due soon), HIGH, " +
      "TAGS, a tracker tab's summary " +
      "(LUCKY, BATTLE, WISHLIST, UNOWN, MEDALS, GYMS) or ACCOUNTS (summary).",
    values: HOME_SECTIONS,
  });
  const HomeSettingsRef = builder.objectRef<NonNullable<UserDoc["homeSettings"]>>("HomeSettings");
  const WorkingOnBoardRef = builder.objectRef<WorkingOnBoardDoc>("WorkingOnBoard");

  const UserRef = builder.objectRef<UserDoc>("User");
  const AccountRef = builder.objectRef<GoAccountDoc>("GoAccount");
  const NoteRef = builder.objectRef<NoteDoc>("Note");
  const NoteTagRef = builder.objectRef<NoteTagDoc>("NoteTag");
  const LuckyPairRef = builder.objectRef<LuckyPairDoc>("LuckyPair");
  const NotePayloadRef = builder.objectRef<{ account: GoAccountDoc; me: UserDoc }>(
    "NoteChangePayload",
  );
  const GroupColorEnum = builder.enumType("GroupColor", {
    description: "A color picked for a group's box.",
    values: GROUP_COLORS,
  });
  const GroupRef = builder.objectRef<AccountGroupDoc>("AccountGroup");
  const BulkAccountsPayloadRef = builder.objectRef<{
    me: UserDoc;
    created: number;
    skipped: string[];
  }>("BulkAccountsPayload");
  const ImportSummaryRef = builder.objectRef<ImportSummary>("ImportSummary");
  const ImportAccountsPayloadRef = builder.objectRef<{ me: UserDoc; summary: ImportSummary }>(
    "ImportAccountsPayload",
  );

  const PokemonTypeEnum = builder.enumType("PokemonType", { values: POKEMON_TYPES });
  const BattlePartyTypeEnum = builder.enumType("BattlePartyType", {
    description: "What a battle party is for: one of the 18 types, or GENERIC (any type).",
    values: PARTY_TYPES,
  });
  const PokemonRef = builder.objectRef<PokemonEntry>("Pokemon");
  const BattleRatingEnum = builder.enumType("BattleRating", {
    description: "The owner's own rank for a battle party, S (best) to D.",
    values: BATTLE_RATINGS,
  });
  const OwnedPokemonRef = builder.objectRef<OwnedPokemon>("OwnedPokemon");
  const MoveRef = builder.objectRef<{ id: string; elite: boolean }>("Move");
  const BattlePartyRef = builder.objectRef<BattlePartyDoc>("BattleParty");
  const TradeFodderRef = builder.objectRef<TradeFodderDoc>("TradeFodder");
  const GymRef = builder.objectRef<GymDoc>("Gym");
  const MedalCategoryEnum = builder.enumType("MedalCategory", { values: MEDAL_CATEGORIES });
  const MedalRef = builder.objectRef<OwnerMedal>("Medal");
  const MedalTierEnum = builder.enumType("MedalTier", { values: MEDAL_TIERS });
  const MedalProgressRef = builder.objectRef<MedalProgressDoc>("MedalProgress");
  const UnownVariantEnum = builder.enumType("UnownVariant", {
    description: "A kind of Unown, tracked separately: normal, shiny, lucky, XXL or XXS.",
    values: UNOWN_VARIANTS.map((v) => v.toUpperCase()) as Uppercase<
      (typeof UNOWN_VARIANTS)[number]
    >[],
  });
  const UnownRef = builder.objectRef<{ accountId: string; doc: UnownDoc | null }>(
    "UnownCollection",
  );
  const WishStateEnum = builder.enumType("WishState", {
    description:
      "One Wishlist box: the account needs it, has it, has one to replace, or not needed.",
    values: WISH_STATES,
  });
  const WishlistColumnRef = builder.objectRef<WishlistColumnDoc>("WishlistColumn");
  const WishlistMarkRef = builder.objectRef<WishlistMarkDoc>("WishlistMark");
  const WishlistTagRef = builder.objectRef<WishlistTagDoc>("WishlistTag");
  const WishlistPageRef = builder.objectRef<WishlistPageDoc>("WishlistPage");
  const WishlistFilterKindEnum = builder.enumType("WishlistFilterKind", {
    description:
      "What one part of a Wishlist page's filter names: a column tag (by id), a Pokémon tag " +
      "or data flag (shiny, legendary), a column (by id) or text.",
    values: WISHLIST_FILTER_KINDS,
  });
  const WishlistFilterChipRef = builder.objectRef<WishlistFilterChipDoc>("WishlistFilterChip");
  const WishlistPagePayloadRef = builder.objectRef<{ page: WishlistPageDoc; me: UserDoc }>(
    "WishlistPagePayload",
  );

  const RaidKindEnum = builder.enumType("RaidKind", {
    description: "Which version of a Pokémon a raid boss is: each one is a boss of its own.",
    values: RAID_KINDS,
  });
  const RaidBossRef = builder.objectRef<Boss>("RaidBoss");
  const CurrentRaidBossRef = builder.objectRef<{ tier: string; boss: Boss }>("CurrentRaidBoss");
  const RaidBossListRef = builder.objectRef<{
    fetchedAt: Date;
    refreshing: boolean;
    bosses: { tier: string; boss: Boss }[];
  }>("RaidBossList");
  const SetRaidedPayloadRef = builder.objectRef<{ account: GoAccountDoc; boss: Boss }>(
    "SetRaidedPayload",
  );
  const SetRaidedForAccountsPayloadRef = builder.objectRef<{
    accounts: GoAccountDoc[];
    boss: Boss;
  }>("SetRaidedForAccountsPayload");
  const PreviousMedalRef = builder.objectRef<PreviousMedal>("PreviousMedal");
  const CheckOffMedalPayloadRef = builder.objectRef<{
    accounts: GoAccountDoc[];
    previous: PreviousMedal[];
  }>("CheckOffMedalPayload");

  const iso = (d: Date) => d.toISOString();

  RaidBossRef.implement({
    description: "A raid boss: a Pokémon as itself, Shadow, Mega or Primal.",
    fields: (t) => ({
      key: t.exposeID("key", { description: '"GOLEM_ALOLA", "ONIX|SHADOW", "CHARIZARD|MEGA_X".' }),
      name: t.exposeString("name", { description: '"Golem (Alola)", "Shadow Onix".' }),
      kind: t.field({ type: RaidKindEnum, resolve: (b) => b.kind }),
      dex: t.exposeInt("dex"),
      imageUrl: t.string({
        nullable: true,
        description: "Its picture (a Mega's plain one if its own isn't uploaded), or null.",
        resolve: (b) => b.imageUrl,
      }),
    }),
  });

  CurrentRaidBossRef.implement({
    description: "A boss in raids now.",
    fields: (t) => ({
      tier: t.exposeString("tier", { description: 'Its raid level: "5-Star", "Mega".' }),
      boss: t.field({ type: RaidBossRef, resolve: (b) => b.boss }),
    }),
  });

  RaidBossListRef.implement({
    description: "The bosses in raids now, from LeekDuck.com via pokemon-go-api.",
    fields: (t) => ({
      fetchedAt: t.string({ resolve: (l) => iso(l.fetchedAt) }),
      refreshing: t.exposeBoolean("refreshing", {
        description: "Whether a newer list is being fetched: ask again in a few seconds.",
      }),
      bosses: t.field({ type: [CurrentRaidBossRef], resolve: (l) => l.bosses }),
    }),
  });

  PokemonRef.implement({
    description: "A Pokémon species or one of its forms, from pokemon-go-api.",
    fields: (t) => ({
      id: t.exposeID("id", { description: 'The form ("RATTATA_ALOLA") or species ("RATTATA").' }),
      dex: t.exposeInt("dex"),
      species: t.exposeString("species"),
      name: t.exposeString("name", { description: '"Rattata"' }),
      form: t.string({
        nullable: true,
        description: '"Alola", "Fall 2019", "A"; null for the base form.',
        resolve: (p) => p.form,
      }),
      types: t.field({ type: [PokemonTypeEnum], resolve: (p) => p.types }),
      legendary: t.boolean({ resolve: (p) => p.pokemonClass === "LEGENDARY" }),
      mythical: t.boolean({ resolve: (p) => p.pokemonClass === "MYTHIC" }),
      ultraBeast: t.boolean({ resolve: (p) => p.pokemonClass === "ULTRA_BEAST" }),
      costume: t.exposeBoolean("costume"),
      raidKinds: t.field({
        type: [RaidKindEnum],
        description: "The kinds of raid boss it can be.",
        resolve: (p) => raidKindsOf(p),
      }),
      imageUrl: t.string({
        nullable: true,
        description:
          "The game icon from the owner's Cloudinary, or the nearest uploaded one (its plain " +
          "Pokémon's or first form's); null when none is uploaded.",
        resolve: (p) => (p.icon ? pokemonImage(p.icon) : null),
      }),
      shinyImageUrl: t.string({
        nullable: true,
        description: "The shiny game icon, or null when it isn't uploaded.",
        resolve: (p) => (p.shinyIcon ? pokemonImage(p.shinyIcon) : null),
      }),
      ...(Object.fromEntries(
        (
          [
            ["megaImageUrl", "megaIcon", "Its Mega (or Primal) picture, when uploaded."],
            ["megaShinyImageUrl", "megaShinyIcon", "Its shiny Mega picture, when uploaded."],
            ["gigantamaxImageUrl", "gigantamaxIcon", "Its Gigantamax picture, when uploaded."],
            [
              "gigantamaxShinyImageUrl",
              "gigantamaxShinyIcon",
              "Its shiny Gigantamax picture, when uploaded.",
            ],
            ["femaleImageUrl", "femaleIcon", "Its female picture, when it has a different one."],
            ["femaleShinyImageUrl", "femaleShinyIcon", "Its shiny female picture, when uploaded."],
          ] as const
        ).map(([field, key, description]) => [
          field,
          t.string({
            nullable: true,
            description,
            resolve: (p) => {
              const icon = p[key];
              return icon ? pokemonImage(icon) : null;
            },
          }),
        ]),
      ) as Record<
        | "megaImageUrl"
        | "megaShinyImageUrl"
        | "gigantamaxImageUrl"
        | "gigantamaxShinyImageUrl"
        | "femaleImageUrl"
        | "femaleShinyImageUrl",
        ReturnType<typeof t.string>
      >),
      baseAttack: t.int({ nullable: true, resolve: (p) => p.stats?.attack ?? null }),
      baseDefense: t.int({ nullable: true, resolve: (p) => p.stats?.defense ?? null }),
      baseStamina: t.int({ nullable: true, resolve: (p) => p.stats?.stamina ?? null }),
      fastMoves: t.field({
        type: [MoveRef],
        description: "Fast moves it can know, elite ones included (empty if the data has none).",
        resolve: (p) =>
          (p.fastMoves ?? []).map((id) => ({ id, elite: !!p.eliteMoves?.includes(id) })),
      }),
      chargedMoves: t.field({
        type: [MoveRef],
        description: "Charged moves it can know, elite and shadow/purified ones included.",
        resolve: (p) =>
          (p.chargedMoves ?? []).map((id) => ({ id, elite: !!p.eliteMoves?.includes(id) })),
      }),
    }),
  });

  MoveRef.implement({
    description:
      "A move a Pokémon can know. No `id` field on purpose: whether it's elite depends on the Pokémon.",
    fields: (t) => ({
      moveId: t.string({ description: 'The game\'s id ("FIRE_SPIN_FAST").', resolve: (m) => m.id }),
      name: t.string({ description: '"Fire Spin"', resolve: (m) => moveName(m.id) }),
      elite: t.boolean({
        description: "Needs an Elite TM, or comes only with shadow or purified Pokémon.",
        resolve: (m) => m.elite,
      }),
    }),
  });

  OwnedPokemonRef.implement({
    description:
      "A Pokémon an account owns, with its tags. Shared by the trackers (battle parties first).",
    fields: (t) => ({
      pokemonId: t.exposeID("pokemonId", { description: "The Pokémon's id (species or form)." }),
      id: t.string({
        nullable: true,
        description:
          "A stable id for this particular kept Pokémon, so notes can attach to it. Null for " +
          "ones kept before this existed.",
        resolve: (p) => p.id ?? null,
      }),
      ...(Object.fromEntries(
        OWNED_POKEMON_FLAGS.map((f) => [f, t.boolean({ resolve: (p) => !!p[f] })]),
      ) as Record<(typeof OWNED_POKEMON_FLAGS)[number], ReturnType<typeof t.boolean>>),
      background: t.boolean({
        description: "Whether it has a special background: `locationCard`, or only tagged.",
        resolve: (p) => hasBackground(p),
      }),
      level: t.float({ nullable: true, resolve: (p) => p.level ?? null }),
      cp: t.int({ nullable: true, resolve: (p) => p.cp ?? null }),
      ivAttack: t.int({ nullable: true, resolve: (p) => p.ivAttack ?? null }),
      ivDefense: t.int({ nullable: true, resolve: (p) => p.ivDefense ?? null }),
      ivStamina: t.int({ nullable: true, resolve: (p) => p.ivStamina ?? null }),
      fastMove: t.string({ nullable: true, resolve: (p) => p.fastMove ?? null }),
      chargedMove: t.string({ nullable: true, resolve: (p) => p.chargedMove ?? null }),
      chargedMove2: t.string({ nullable: true, resolve: (p) => p.chargedMove2 ?? null }),
      locationCard: t.string({
        nullable: true,
        description: 'Its special background\'s file name ("lc_GoFest2024_madrid"), or null.',
        resolve: (p) => p.locationCard ?? null,
      }),
      pokemon: t.field({
        type: PokemonRef,
        nullable: true,
        description: "The Pokémon itself; null if it's unknown or Pokémon data is unavailable.",
        resolve: (p, _args, ctx) => pokemonById(ctx, p.pokemonId),
      }),
    }),
  });

  BattlePartyRef.implement({
    description: "One account's attackers of one type, or of any type for a Generic party.",
    fields: (t) => ({
      id: t.id({ resolve: (p) => `${p.accountId.toString()}:${p.type}` }),
      type: t.field({ type: BattlePartyTypeEnum, resolve: (p) => p.type }),
      rating: t.field({
        type: BattleRatingEnum,
        nullable: true,
        // Ratings saved before the S–D ranks read as not rated until the party is saved again.
        resolve: (p) => ratingOf(p.rating),
      }),
      members: t.field({ type: [OwnedPokemonRef], resolve: (p) => p.members }),
      updatedAt: t.string({ resolve: (p) => iso(p.updatedAt) }),
    }),
  });

  MedalRef.implement({
    description:
      "A medal with its bronze, silver, gold and platinum targets: built in (maybe with the " +
      "owner's own targets) or one of the owner's own.",
    fields: (t) => ({
      id: t.id({ resolve: (m) => m.key }),
      name: t.exposeString("name"),
      description: t.exposeString("description"),
      category: t.field({ type: MedalCategoryEnum, resolve: (m) => m.category }),
      targets: t.intList({ resolve: (m) => m.targets }),
      builtIn: t.exposeBoolean("builtIn"),
      defaultTargets: t.intList({
        nullable: true,
        description: "A built-in medal's own targets, when the owner has changed them.",
        resolve: (m) => m.defaultTargets,
      }),
    }),
  });

  MedalProgressRef.implement({
    description:
      "How far one account is on one medal: a count, or only a tier picked without one " +
      "(medals with neither are left out).",
    fields: (t) => ({
      id: t.id({ resolve: (p) => `${p.accountId.toString()}:${p.medalKey}` }),
      medalKey: t.exposeID("medalKey"),
      progress: t.int({
        nullable: true,
        description: "The count; null when only a tier was picked.",
        resolve: (p) => p.progress ?? null,
      }),
      tier: t.field({
        type: MedalTierEnum,
        nullable: true,
        description: "The tier picked without a count; null when there's a count.",
        resolve: (p) => (p.progress == null ? (p.tier ?? null) : null),
      }),
      updatedAt: t.string({
        description: "When it was last saved (saving the same value again counts).",
        resolve: (p) => iso(p.updatedAt),
      }),
    }),
  });

  UnownRef.implement({
    description:
      "Which Unown letters an account has, per kind. Letters are A–Z, ! and ?, in that order.",
    fields: (t) => ({
      id: t.id({ resolve: (u) => u.accountId }),
      ...(Object.fromEntries(
        UNOWN_VARIANTS.map((v) => [
          v,
          t.stringList({ resolve: (u) => sortLetters(u.doc?.[v] ?? []) }),
        ]),
      ) as Record<(typeof UNOWN_VARIANTS)[number], ReturnType<typeof t.stringList>>),
    }),
  });

  TradeFodderRef.implement({
    description: "A Pokémon one account has to trade, with how many.",
    fields: (t) => ({
      id: t.id({ resolve: (e) => e._id.toString() }),
      accountId: t.id({ resolve: (e) => e.accountId.toString() }),
      pokemon: t.field({ type: OwnedPokemonRef, resolve: (e) => e.pokemon }),
      quantity: t.exposeInt("quantity"),
      note: t.string({ resolve: (e) => e.note ?? "" }),
      createdAt: t.string({ resolve: (e) => iso(e.createdAt) }),
      position: t.float({
        nullable: true,
        description:
          "Its place in the account's own order, once that account's Pokémon have been " +
          "dragged; null before that and for ones added since (they come after, oldest first).",
        resolve: (e) => e.position ?? null,
      }),
    }),
  });

  GymRef.implement({
    description: "A gym where one account has a Pokémon, and when it went in.",
    fields: (t) => ({
      id: t.id({ resolve: (g) => g._id.toString() }),
      accountId: t.id({ resolve: (g) => g.accountId.toString() }),
      latitude: t.exposeFloat("latitude"),
      longitude: t.exposeFloat("longitude"),
      name: t.string({ resolve: (g) => g.name ?? "" }),
      addedAt: t.string({ resolve: (g) => iso(g.addedAt) }),
      createdAt: t.string({ resolve: (g) => iso(g.createdAt) }),
    }),
  });

  WishlistColumnRef.implement({
    description: "A Pokémon on the Wishlist, and how many of it each account should have.",
    fields: (t) => ({
      id: t.id({ resolve: (c) => c._id.toString() }),
      pokemon: t.field({ type: OwnedPokemonRef, resolve: (c) => c.pokemon }),
      count: t.exposeInt("count"),
      label: t.string({
        nullable: true,
        description: "A name of the owner's own, shown instead of the Pokémon's.",
        resolve: (c) => c.label || null,
      }),
      note: t.string({
        nullable: true,
        description: "A short note, shown on hover.",
        resolve: (c) => c.note || null,
      }),
      tagIds: t.idList({
        description: "The owner's column tags on it (see `User.wishlistTags`).",
        resolve: (c) => (c.tagIds ?? []).map(String),
      }),
    }),
  });

  WishlistTagRef.implement({
    description: "One of the owner's Wishlist column tags.",
    fields: (t) => ({
      id: t.id({ resolve: (tag) => tag._id.toString() }),
      name: t.exposeString("name"),
      color: t.string({ description: "The chip's #rrggbb color.", resolve: (tag) => tag.color }),
      textColor: t.string({
        description: "White or black, whichever reads better on `color`.",
        resolve: (tag) => tagTextColor(tag.color),
      }),
    }),
  });

  WishlistFilterChipRef.implement({
    description: "One part of a Wishlist page's filter.",
    fields: (t) => ({
      kind: t.field({ type: WishlistFilterKindEnum, resolve: (c) => c.kind }),
      value: t.exposeString("value", {
        description: "The column tag's or column's id, the flag, or the text.",
      }),
    }),
  });

  WishlistPageRef.implement({
    description:
      "A Wishlist page: a saved filter of columns with its own name and column order. A " +
      "column shows when any part of the filter matches it (no parts: every column).",
    fields: (t) => ({
      id: t.id({ resolve: (p) => p._id.toString() }),
      name: t.exposeString("name"),
      filter: t.field({ type: [WishlistFilterChipRef], resolve: (p) => p.filter ?? [] }),
      order: t.idList({
        description:
          "Its column order (column ids); columns it doesn't list go after, in the main order.",
        resolve: (p) => (p.order ?? []).map(String),
      }),
    }),
  });

  WishlistPagePayloadRef.implement({
    description: "After a Wishlist page is made: the page, and the owner with every page.",
    fields: (t) => ({
      page: t.field({ type: WishlistPageRef, resolve: (p) => p.page }),
      me: t.field({ type: UserRef, resolve: (p) => p.me }),
    }),
  });

  WishlistMarkRef.implement({
    description:
      "One account's boxes in one Wishlist column, in order; boxes past the end are NEED.",
    fields: (t) => ({
      columnId: t.id({ resolve: (m) => m.columnId.toString() }),
      slots: t.field({ type: [WishStateEnum], resolve: (m) => m.slots }),
    }),
  });

  HomeSettingsRef.implement({
    description: "What Home leaves out by default (everything else shows).",
    fields: (t) => ({
      hiddenSections: t.field({ type: [HomeSectionEnum], resolve: (s) => s.hiddenSections }),
      hiddenTabs: t.field({ type: [NoteTabEnum], resolve: (s) => s.hiddenTabs }),
      hiddenTagIds: t.idList({ resolve: (s) => s.hiddenTagIds.map((id) => id.toString()) }),
    }),
  });

  WorkingOnBoardRef.implement({
    description:
      "A board of Home's Currently Working On: the notes pinned to it and, when any filter is " +
      "set, the open notes pinned nowhere that match every part set (any of a part's values).",
    fields: (t) => ({
      id: t.id({ resolve: (b) => b._id.toString() }),
      name: t.exposeString("name"),
      tagIds: t.idList({ resolve: (b) => b.tagIds.map(String) }),
      tabs: t.field({ type: [NoteTabEnum], resolve: (b) => b.tabs }),
      accountIds: t.idList({ resolve: (b) => b.accountIds.map(String) }),
      highOnly: t.boolean({ resolve: (b) => b.highOnly ?? false }),
    }),
  });

  UserRef.implement({
    description: "The signed-in person.",
    fields: (t) => ({
      workingOnBoards: t.field({
        type: [WorkingOnBoardRef],
        description:
          'Home\'s Currently Working On boards, in order (the first time: one, "Pinned"). The pin ' +
          "button puts notes on the first.",
        resolve: (u) => (u.workingOnBoards?.length ? u.workingOnBoards : boardsOf(u._id)),
      }),
      homeSettings: t.field({
        type: HomeSettingsRef,
        description: "What Home leaves out by default.",
        resolve: (u) => ({
          hiddenSections: u.homeSettings?.hiddenSections ?? [],
          hiddenTabs: u.homeSettings?.hiddenTabs ?? [],
          hiddenTagIds: u.homeSettings?.hiddenTagIds ?? [],
        }),
      }),
      id: t.id({ resolve: (u) => u._id.toString() }),
      name: t.string({ nullable: true, resolve: (u) => u.name }),
      email: t.string({ resolve: (u) => u.email }),
      accounts: t.field({
        type: [AccountRef],
        description: "Their Pokémon GO accounts, in their own order.",
        resolve: (u) => accountsOf(u._id),
      }),
      noteTags: t.field({
        type: [NoteTagRef],
        description: "Their note tags, oldest first (the default ones are added the first time).",
        resolve: (u, _args, ctx) => ctx.loaders.noteTagsByOwner.load(u._id.toString()),
      }),
      notes: t.field({
        type: [NoteRef],
        description:
          "Every note on every account: open first, High first, soonest due, newest first.",
        resolve: async (u) =>
          (await NoteModel.find({ ownerId: u._id }).lean<NoteDoc[]>()).sort(compareNotes),
      }),
      medals: t.field({
        type: [MedalRef],
        description: "Every medal: the built-in ones (with their changes), then their own.",
        resolve: (u) => medalsOf(u._id),
      }),
      tradeFodder: t.field({
        type: [TradeFodderRef],
        description:
          "Every account's Pokémon to trade (not the bulk ones), in each account's own order " +
          "(then oldest first).",
        resolve: async (u) => inOutboxOrder(await fodderOnPage({ ownerId: u._id }, false)),
      }),
      bulkTradeFodder: t.field({
        type: [TradeFodderRef],
        description:
          "Every account's bulk Pokémon to trade (the Outbox's Bulk page), in each account's " +
          "own order (then oldest first).",
        resolve: async (u) => inOutboxOrder(await fodderOnPage({ ownerId: u._id }, true)),
      }),
      gyms: t.field({
        type: [GymRef],
        description: "Every account's gyms, longest in first.",
        resolve: (u) =>
          GymModel.find({ ownerId: u._id }).sort({ addedAt: 1, _id: 1 }).lean<GymDoc[]>(),
      }),
      wishlistColumns: t.field({
        type: [WishlistColumnRef],
        description:
          "Their Wishlist columns, in order. The first read adds the default ones (Zacian, " +
          "Zamazenta, Necrozma, Kyurem, Rayquaza, Kyogre, Groudon).",
        resolve: (u, _args, ctx) => wishlistColumnsOf(ctx, u),
      }),
      wishlistTags: t.field({
        type: [WishlistTagRef],
        description: "Their Wishlist column tags, oldest first.",
        resolve: (u) => wishlistTagsOf(u._id),
      }),
      wishlistPages: t.field({
        type: [WishlistPageRef],
        description: "Their Wishlist pages, by name.",
        resolve: (u) => wishlistPagesOf(u._id),
      }),
      groups: t.field({
        type: [GroupRef],
        description: "Their account groups: favorites first, then by name.",
        resolve: (u) => groupsOf(u._id),
      }),
      luckyPairs: t.field({
        type: [LuckyPairRef],
        description: "Pairs of their accounts that are lucky friends.",
        resolve: (u) =>
          LuckyPairModel.find({ ownerId: u._id }).sort({ createdAt: 1 }).lean<LuckyPairDoc[]>(),
      }),
    }),
  });

  LuckyPairRef.implement({
    description: "Two of the owner's accounts that are lucky friends.",
    fields: (t) => ({
      id: t.id({ resolve: (p) => p.pairKey }),
      accountIds: t.idList({
        description: "The two accounts, in a fixed order.",
        resolve: (p) => p.accountIds.map((id) => id.toString()),
      }),
      since: t.string({ resolve: (p) => iso(p.createdAt) }),
    }),
  });

  GroupRef.implement({
    description: "A named group of the owner's accounts, with tags and a favorite star.",
    fields: (t) => ({
      id: t.id({ resolve: (g) => g._id.toString() }),
      name: t.exposeString("name"),
      tags: t.stringList({ resolve: (g) => g.tags ?? [] }),
      favorite: t.boolean({ resolve: (g) => g.favorite ?? false }),
      color: t.field({
        type: GroupColorEnum,
        nullable: true,
        description: "The picked box color, or null for the default (team color or neutral).",
        resolve: (g) => g.color ?? null,
      }),
    }),
  });

  AccountRef.implement({
    description: "A Pokémon GO account.",
    fields: (t) => ({
      id: t.id({ resolve: (a) => a._id.toString() }),
      name: t.exposeString("name"),
      team: t.field({ type: TeamEnum, resolve: (a) => a.team }),
      level: t.exposeInt("level"),
      friendCode: t.string({
        description: "12 digits, or an empty string.",
        resolve: (a) => a.friendCode ?? "",
      }),
      referralCode: t.string({ resolve: (a) => a.referralCode ?? "" }),
      raidPasses: t.exposeInt("raidPasses"),
      remoteRaidPasses: t.exposeInt("remoteRaidPasses"),
      maxParticles: t.exposeInt("maxParticles"),
      coins: t.int({ resolve: (a) => a.coins ?? 0 }),
      rareCandy: t.int({ resolve: (a) => a.rareCandy ?? 0 }),
      rareCandyXl: t.int({ resolve: (a) => a.rareCandyXl ?? 0 }),
      ...Object.fromEntries(
        TRACKED_COUNTS.map((key) => [
          updatedAtKey(key),
          t.string({
            nullable: true,
            description: `When ${key} last changed, or null if it never has.`,
            resolve: (a) => {
              const at = a[updatedAtKey(key)];
              return at ? iso(at) : null;
            },
          }),
        ]),
      ),
      medalsUpdatedAt: t.string({
        nullable: true,
        description:
          "When any of its medal progress was last saved (even unchanged or cleared), or null " +
          "if it never has.",
        resolve: (a) => (a.medalsUpdatedAt ? iso(a.medalsUpdatedAt) : null),
      }),
      bulk: t.boolean({
        description: "A bulk account: pages hide it unless their Show bulk accounts toggle is on.",
        resolve: (a) => a.bulk ?? false,
      }),
      favorite: t.boolean({
        description: "Starred: Favorites Only keeps it. The main account is always a favorite.",
        resolve: (a) => a.favorite ?? false,
      }),
      main: t.boolean({
        description: "The owner's main account (at most one): see setMainAccount.",
        resolve: (a) => a.main ?? false,
      }),
      groupId: t.id({
        nullable: true,
        description: "The group it's in (see User.groups), or null.",
        resolve: (a) => a.groupId?.toString() ?? null,
      }),
      position: t.string({
        description:
          "This account's order on one dashboard tab (GENERAL by default), as a fractional-" +
          "index key: sort accounts by it to get that tab's order. Falls back to the GENERAL " +
          "order until the account is dragged on `tab` itself.",
        args: { tab: t.arg({ type: NoteTabEnum, defaultValue: "GENERAL" }) },
        resolve: (a, { tab }) => positionOn(a, (tab ?? "GENERAL") as NoteTab),
      }),
      createdAt: t.string({ resolve: (a) => iso(a.createdAt) }),
      notes: t.field({
        type: [NoteRef],
        description: "This account's notes on every tab: open first, High first, newest first.",
        resolve: (a, _args, ctx) => ctx.loaders.notesByAccount.load(a._id.toString()),
      }),
      medalProgress: t.field({
        type: [MedalProgressRef],
        description: "Its progress on each medal above 0.",
        resolve: (a, _args, ctx) => ctx.loaders.medalProgressByAccount.load(a._id.toString()),
      }),
      unown: t.field({
        type: UnownRef,
        description: "Which Unown letters it has, per kind.",
        resolve: async (a, _args, ctx) => ({
          accountId: a._id.toString(),
          doc: await ctx.loaders.unownByAccount.load(a._id.toString()),
        }),
      }),
      raidedBosses: t.field({
        type: [RaidBossRef],
        description: "Every raid boss it has beaten (Rising Star Tracker), in Pokédex order.",
        resolve: async (a, _args, ctx) => {
          const docs = await ctx.loaders.raidedByAccount.load(a._id.toString());
          if (docs.length === 0) return [];
          const lookup = await raidLookup(ctx);
          const bosses = new Map<string, Boss>();
          for (const d of docs) {
            const boss = bossByKey(lookup, d.key, d.name);
            if (boss) bosses.set(boss.key, boss);
          }
          return [...bosses.values()].sort(compareRaided);
        },
      }),
      battleParties: t.field({
        type: [BattlePartyRef],
        description: "Its battle parties, in type order (types with none are left out).",
        resolve: (a, _args, ctx) => ctx.loaders.battlePartiesByAccount.load(a._id.toString()),
      }),
      wishlist: t.field({
        type: [WishlistMarkRef],
        description: "Its Wishlist boxes, for each column it has marked (the rest are all NEED).",
        resolve: (a, _args, ctx) => ctx.loaders.wishlistByAccount.load(a._id.toString()),
      }),
    }),
  });

  SetRaidedPayloadRef.implement({
    description: "After a raid boss is checked or unchecked: the account, and the boss.",
    fields: (t) => ({
      account: t.field({ type: AccountRef, resolve: (p) => p.account }),
      boss: t.field({ type: RaidBossRef, resolve: (p) => p.boss }),
    }),
  });

  SetRaidedForAccountsPayloadRef.implement({
    description: "After a raid boss is checked or unchecked for many accounts.",
    fields: (t) => ({
      accounts: t.field({
        type: [AccountRef],
        description: "Only the accounts that changed.",
        resolve: (p) => p.accounts,
      }),
      boss: t.field({ type: RaidBossRef, resolve: (p) => p.boss }),
    }),
  });

  PreviousMedalRef.implement({
    description: "What an account had on a medal before it was checked off, for Undo.",
    fields: (t) => ({
      accountId: t.exposeID("accountId"),
      progress: t.exposeInt("progress", { nullable: true }),
      tier: t.field({ type: MedalTierEnum, nullable: true, resolve: (p) => p.tier }),
      updatedAt: t.string({
        nullable: true,
        description: "When that was saved; null when it had nothing.",
        resolve: (p) => (p.updatedAt ? iso(p.updatedAt) : null),
      }),
      medalsUpdatedAt: t.string({
        nullable: true,
        description: "The account's own medalsUpdatedAt before.",
        resolve: (p) => (p.medalsUpdatedAt ? iso(p.medalsUpdatedAt) : null),
      }),
    }),
  });

  CheckOffMedalPayloadRef.implement({
    description: "After a medal is checked off for many accounts.",
    fields: (t) => ({
      accounts: t.field({
        type: [AccountRef],
        description: "Only the accounts that changed.",
        resolve: (p) => p.accounts,
      }),
      previous: t.field({
        type: [PreviousMedalRef],
        description: "What each of them had before; send it to restoreMedalProgress to undo.",
        resolve: (p) => p.previous,
      }),
    }),
  });

  NoteRef.implement({
    fields: (t) => ({
      id: t.id({ resolve: (n) => n._id.toString() }),
      tab: t.field({ type: NoteTabEnum, resolve: (n) => n.tab }),
      text: t.exposeString("text"),
      priority: t.field({ type: NotePriorityEnum, resolve: (n) => n.priority }),
      tags: t.field({
        type: [NoteTagRef],
        description: "Its tags, in the owner's tag order.",
        resolve: async (n, _args, ctx) =>
          tagsOfNote(n, await ctx.loaders.noteTagsByOwner.load(n.ownerId.toString())),
      }),
      dueAt: t.string({
        nullable: true,
        description: "When it should be finished by (ISO time), or null.",
        resolve: (n) => (n.dueAt ? iso(n.dueAt) : null),
      }),
      ownedPokemonId: t.string({
        nullable: true,
        description: "The one Pokémon this note is about, or null for a note on the whole tab.",
        resolve: (n) => n.ownedPokemonId ?? null,
      }),
      subTab: t.string({
        nullable: true,
        description:
          "The part of its tab it's on: a party type on BATTLE, BULK on TRADE; null for the tab " +
          "itself. A Battle note on one Pokémon saved before sub-tabs gets its party's type.",
        resolve: async (n, _args, ctx) => n.subTab ?? (await notePokemon(ctx, n))?.type ?? null,
      }),
      ownedPokemon: t.field({
        type: OwnedPokemonRef,
        nullable: true,
        description: "The Pokémon it's about, while it's still in the party; null otherwise.",
        resolve: async (n, _args, ctx) => (await notePokemon(ctx, n))?.member ?? null,
      }),
      done: t.exposeBoolean("done"),
      pinBoardId: t.id({
        nullable: true,
        description: "The Currently Working On board it's pinned to, or null.",
        resolve: (n) => n.pin?.boardId.toString() ?? null,
      }),
      pinPosition: t.string({
        nullable: true,
        description: "Its place on that board (sorts as plain text), or null.",
        resolve: (n) => n.pin?.position ?? null,
      }),
      createdAt: t.string({ resolve: (n) => iso(n.createdAt) }),
      accountId: t.id({ resolve: (n) => n.accountId.toString() }),
      account: t.field({
        type: AccountRef,
        resolve: async (n, _args, ctx) =>
          (await ctx.loaders.accountById.load(n.accountId.toString()))!,
      }),
    }),
  });

  BulkAccountsPayloadRef.implement({
    description: "After Create Bulk Accounts: the owner, and which names were made or skipped.",
    fields: (t) => ({
      me: t.field({ type: UserRef, resolve: (p) => p.me }),
      created: t.int({ description: "How many accounts were made.", resolve: (p) => p.created }),
      skipped: t.stringList({
        description: "Names left out because the owner already has an account by that name.",
        resolve: (p) => p.skipped,
      }),
    }),
  });

  ImportSummaryRef.implement({
    description: "What Import Accounts adds (or, previewed, would add).",
    fields: (t) => ({
      accounts: t.stringList({
        description: "Names of the accounts added, in the file's order.",
        resolve: (s) => s.accounts,
      }),
      skipped: t.stringList({
        description: "Names left out: the owner already has them (ignoring case), or repeats.",
        resolve: (s) => s.skipped,
      }),
      newGroups: t.stringList({ resolve: (s) => s.newGroups }),
      newTags: t.stringList({ resolve: (s) => s.newTags }),
      newWishlistColumns: t.int({ resolve: (s) => s.newWishlistColumns }),
      newBoards: t.stringList({
        description: "Currently Working On boards added (by name; the owner's own are kept).",
        resolve: (s) => s.newBoards,
      }),
      newMedals: t.int({
        description: "Medals of the owner's own added.",
        resolve: (s) => s.newMedals,
      }),
      changedMedals: t.int({
        description: "Built-in medals given the file's targets.",
        resolve: (s) => s.changedMedals,
      }),
      warnings: t.stringList({
        description: "Things in the file that were left out, and why.",
        resolve: (s) => s.warnings,
      }),
    }),
  });

  ImportAccountsPayloadRef.implement({
    description: "After Import Accounts: the owner, and what was added.",
    fields: (t) => ({
      me: t.field({ type: UserRef, resolve: (p) => p.me }),
      summary: t.field({ type: ImportSummaryRef, resolve: (p) => p.summary }),
    }),
  });

  NoteTagRef.implement({
    description: "One of the owner's note tags.",
    fields: (t) => ({
      id: t.id({ resolve: (tag) => tag._id.toString() }),
      name: t.exposeString("name"),
      color: t.string({ description: "The chip's #rrggbb color.", resolve: (tag) => tag.color }),
      textColor: t.string({
        description: "White or black, whichever reads better on `color`.",
        resolve: (tag) => tagTextColor(tag.color),
      }),
    }),
  });

  NotePayloadRef.implement({
    description: "After a note changes: its account's notes and the whole feed, both fresh.",
    fields: (t) => ({
      account: t.field({ type: AccountRef, resolve: (p) => p.account }),
      me: t.field({ type: UserRef, resolve: (p) => p.me }),
    }),
  });

  const GroupInput = builder.inputType("GroupInput", {
    description: "Group fields. Leave a field out to keep it; send color null for the default.",
    fields: (t) => ({
      name: t.string(),
      tags: t.stringList(),
      favorite: t.boolean(),
      color: t.field({ type: GroupColorEnum }),
    }),
  });

  /** GroupInput → patch: like `given`, but an explicit null color is kept (back to default). */
  const groupFields = (input: Record<string, unknown>) => ({
    ...given(input),
    ...("color" in input ? { color: input.color ?? null } : {}),
  });

  const WorkingOnBoardInput = builder.inputType("WorkingOnBoardInput", {
    description: "A Currently Working On board: its name and filter (empty lists: no filter).",
    fields: (t) => ({
      name: t.string({ required: true }),
      tagIds: t.idList({ required: true, description: "Notes with any of these tags." }),
      tabs: t.field({ type: [NoteTabEnum], required: true, description: "On any of these tabs." }),
      accountIds: t.idList({ required: true, description: "On any of these accounts." }),
      highOnly: t.boolean({ required: true, description: "Only High priority notes." }),
    }),
  });

  const AccountInput = builder.inputType("AccountInput", {
    description:
      "Account fields. Leave a field out to keep it (or, when creating, to use its default).",
    fields: (t) => ({
      name: t.string(),
      team: t.field({ type: TeamEnum }),
      level: t.int(),
      friendCode: t.string({ description: "12 digits; spaces and dashes are ignored." }),
      referralCode: t.string(),
      raidPasses: t.int(),
      remoteRaidPasses: t.int(),
      maxParticles: t.int(),
      coins: t.int(),
      rareCandy: t.int(),
      rareCandyXl: t.int(),
      bulk: t.boolean(),
      favorite: t.boolean({ description: "The main account can't be unstarred." }),
    }),
  });

  const NewAccountNoteInput = builder.inputType("NewAccountNoteInput", {
    description: "A General note written while adding an account.",
    fields: (t) => ({
      text: t.string({ required: true }),
      priority: t.field({ type: NotePriorityEnum }),
      tagIds: t.idList(),
      dueAt: t.string({ description: "When it should be finished by (ISO time)." }),
    }),
  });

  const MedalInput = builder.inputType("MedalInput", {
    description: "A medal's name, description and targets (only the targets for a built-in one).",
    fields: (t) => ({
      name: t.string(),
      description: t.string(),
      targets: t.intList({ required: true }),
    }),
  });

  const PreviousMedalInput = builder.inputType("PreviousMedalInput", {
    description: "A PreviousMedal, sent back to put it back.",
    fields: (t) => ({
      accountId: t.id({ required: true }),
      progress: t.int(),
      tier: t.field({ type: MedalTierEnum }),
      updatedAt: t.string(),
      medalsUpdatedAt: t.string(),
    }),
  });

  const GymInput = builder.inputType("GymInput", {
    description: "A gym: its coordinates, an optional name and when the Pokémon went in.",
    fields: (t) => ({
      latitude: t.float({ required: true }),
      longitude: t.float({ required: true }),
      name: t.string(),
      addedAt: t.string({ required: true, description: "When the Pokémon went in (ISO time)." }),
    }),
  });

  const WishlistFilterChipInput = builder.inputType("WishlistFilterChipInput", {
    fields: (t) => ({
      kind: t.field({ type: WishlistFilterKindEnum, required: true }),
      value: t.string({ required: true }),
    }),
  });

  const OwnedPokemonInput = builder.inputType("OwnedPokemonInput", {
    fields: (t) => ({
      pokemonId: t.id({ required: true }),
      id: t.string({
        description: "This Pokémon's own stable id, kept as-is when editing an existing one.",
      }),
      ...(Object.fromEntries(OWNED_POKEMON_FLAGS.map((f) => [f, t.boolean()])) as Record<
        (typeof OWNED_POKEMON_FLAGS)[number],
        ReturnType<typeof t.boolean>
      >),
      level: t.float({ description: "1 to 51, in half steps." }),
      cp: t.int(),
      ivAttack: t.int({ description: "0 to 15, like each IV." }),
      ivDefense: t.int(),
      ivStamina: t.int(),
      fastMove: t.string({ description: 'A move id ("FIRE_SPIN_FAST"), or free text.' }),
      chargedMove: t.string(),
      chargedMove2: t.string({ description: "The second charged move, once unlocked." }),
      locationCard: t.string({
        description: "A background from src/lib/location-cards.ts, by file name.",
      }),
    }),
  });

  builder.queryType({
    fields: (t) => ({
      me: t.field({
        type: UserRef,
        description: "The signed-in person (UNAUTHENTICATED when signed out).",
        resolve: (_root, _args, ctx) => me(ctx),
      }),
      account: t.field({
        type: AccountRef,
        args: { id: t.arg.id({ required: true }) },
        resolve: (_root, { id }, ctx) => ownedAccount(ctx, id),
      }),
      accountExport: t.string({
        description:
          "Every account and everything tracked for it, as the JSON text of an export file " +
          "(src/lib/account-transfer.ts).",
        resolve: async (_root, _args, ctx) => {
          const ownerId = requireUserId(ctx);
          const file = await buildExport(
            ownerId,
            await accountsOf(ownerId),
            await noteTagsOf(ownerId),
            await boardsOf(ownerId),
          );
          return JSON.stringify(file, null, 2);
        },
      }),
      importPreview: t.field({
        type: ImportSummaryRef,
        description:
          "What importing this export file's text would add, without saving anything. " +
          "BAD_USER_INPUT (listing the problems) when it isn't a valid export.",
        args: { data: t.arg.string({ required: true }) },
        resolve: (_root, { data }, ctx) => runImport(ctx, data, false),
      }),
      pokemonSearch: t.field({
        type: [PokemonRef],
        description:
          "Pokémon whose name, form or dex number matches `query`, best first; costumes are left out " +
          "(see pokemonCostumes). POKEMON_DATA_UNAVAILABLE when the list can't be loaded.",
        args: {
          query: t.arg.string({ required: true }),
          type: t.arg({ type: PokemonTypeEnum }),
          limit: t.arg.int({ defaultValue: 20 }),
        },
        resolve: async (_root, { query, type, limit }, ctx) => {
          const max = parse(z.number().int().min(1).max(50), limit ?? 20);
          const q = parse(z.string().max(60, "Search for at most 60 characters"), query);
          return searchPokemon(await pokemonList(ctx), q, { type, limit: max });
        },
      }),
      pokemon: t.field({
        type: PokemonRef,
        nullable: true,
        args: { id: t.arg.id({ required: true }) },
        resolve: async (_root, { id }, ctx) =>
          (await pokemonList(ctx)).find((p) => p.id === id) ?? null,
      }),
      pokemonForms: t.field({
        type: [PokemonRef],
        description: 'Every form of a species, base form first (e.g. "UNOWN" for the letters).',
        args: { species: t.arg.string({ required: true }) },
        resolve: async (_root, { species }, ctx) =>
          (await pokemonList(ctx)).filter((p) => p.species === species.toUpperCase()),
      }),
      raidBosses: t.field({
        type: RaidBossListRef,
        description:
          "The bosses in raids now, as last fetched (once an hour at most, when someone looks). " +
          "RAID_DATA_UNAVAILABLE when there are none saved and the API can't be reached.",
        resolve: (_root, _args, ctx) => currentRaids(ctx),
      }),
      pokemonCostumes: t.field({
        type: [PokemonRef],
        description:
          "The Costume box's choices for a Pokémon, by its id (its own or a costume's): the form " +
          "without a costume first, then each of its costumes in the game data's order. Empty when " +
          "that form has none.",
        args: { id: t.arg.id({ required: true }) },
        resolve: async (_root, { id }, ctx) => costumeChoices(await pokemonList(ctx), id),
      }),
    }),
  });

  builder.mutationType({
    fields: (t) => ({
      createAccount: t.field({
        type: UserRef,
        description:
          "Add an account at the end of the owner's order, optionally in a group (an existing " +
          "one, `groupId`, or a new one named `newGroupName`) and with General notes. " +
          "Everything is checked before anything is saved. Returns the owner.",
        args: {
          input: t.arg({ type: AccountInput, required: true }),
          groupId: t.arg.id(),
          newGroupName: t.arg.string({ description: "Create a group with this name for it." }),
          notes: t.arg({ type: [NewAccountNoteInput], description: "General notes, in order." }),
        },
        resolve: async (_root, { input, groupId, newGroupName, notes }, ctx) => {
          const ownerId = requireUserId(ctx);
          const fields = parse(newAccountSchema, given(input));
          const groupFor = await groupChoice(ctx, groupId, newGroupName);
          const newNotes = [];
          for (const note of notes ?? []) {
            newNotes.push({
              text: parse(noteTextSchema, note.text),
              priority: (note.priority ?? "NORMAL") as NotePriority,
              tagIds: note.tagIds ? await ownedTagIds(ctx, note.tagIds) : [],
              dueAt: note.dueAt ? parse(dueAtSchema, note.dueAt) : null,
            });
          }
          await checkAccountNameFree(ownerId, fields.name);
          await checkRoom(ownerId, { accounts: 1, notes: newNotes.length });

          const group = await groupFor();
          const last = (await accountsOf(ownerId)).at(-1);
          const [position] = positionsAfter(last ? positionOn(last, "GENERAL") : null, 1);
          // Counts entered above 0 count as updated now; ones left at 0 were never entered.
          const now = new Date();
          const stamps = Object.fromEntries(
            TRACKED_COUNTS.filter((key) => (fields[key] ?? 0) > 0).map((key) => [
              updatedAtKey(key),
              now,
            ]),
          );
          const account = await GoAccountModel.create({
            ...ACCOUNT_DEFAULTS,
            ...fields,
            ...stamps,
            ownerId,
            groupId: group?._id ?? null,
            positions: { GENERAL: position },
          });
          if (newNotes.length > 0) {
            // A millisecond apart, so they list newest first as if added one at a time.
            await NoteModel.create(
              newNotes.map((note, i) => ({
                ...note,
                ownerId,
                accountId: account._id,
                tab: "GENERAL" as const,
                ownedPokemonId: null,
                createdAt: new Date(now.getTime() + i),
              })),
            );
          }
          return me(ctx);
        },
      }),

      importAccounts: t.field({
        type: ImportAccountsPayloadRef,
        description:
          "Add the accounts in an export file's text whose names the owner doesn't have yet, " +
          "with everything tracked for them and the groups, tags, Wishlist columns and medals " +
          "they use. All or nothing. Returns the owner and what was added.",
        args: { data: t.arg.string({ required: true }) },
        resolve: async (_root, { data }, ctx) => {
          const summary = await runImport(ctx, data, true);
          return { me: await me(ctx), summary };
        },
      }),

      createBulkAccounts: t.field({
        type: BulkAccountsPayloadRef,
        description:
          "Add bulk accounts named `prefix` plus each number from `startAt` (0 or 1) to `last`, " +
          'padded to `digits` ("aaa", 50, 4 → aaa0000 … aaa0050), at the end of the owner\'s ' +
          "order, with one team and optionally a group (`groupId`, or a new one named " +
          "`newGroupName`, only made if an account is). Names the owner already has (ignoring " +
          "case) are skipped. Everything is checked before anything is saved.",
        args: {
          prefix: t.arg.string({ required: true }),
          last: t.arg.int({ required: true }),
          digits: t.arg.int({ required: true }),
          startAt: t.arg.int({ required: true }),
          team: t.arg({ type: TeamEnum }),
          groupId: t.arg.id(),
          newGroupName: t.arg.string({ description: "Create a group with this name for them." }),
        },
        resolve: async (_root, args, ctx) => {
          const ownerId = requireUserId(ctx);
          const spec = parse(bulkAccountsSchema, {
            prefix: args.prefix,
            last: args.last,
            digits: args.digits,
            startAt: args.startAt,
          });
          const team = parse(newAccountSchema.shape.team, args.team ?? undefined);
          const groupFor = await groupChoice(ctx, args.groupId, args.newGroupName);

          const accounts = await accountsOf(ownerId);
          const taken = new Set(accounts.map((a) => accountNameKey(a.name)));
          const names: string[] = [];
          const skipped: string[] = [];
          for (const name of bulkNames(spec)) {
            const key = accountNameKey(name);
            if (taken.has(key)) skipped.push(name);
            else {
              names.push(name);
              taken.add(key);
            }
          }
          await checkRoom(ownerId, { accounts: names.length });
          if (names.length) {
            const group = await groupFor();
            const last = accounts.at(-1);
            const positions = positionsAfter(
              last ? positionOn(last, "GENERAL") : null,
              names.length,
            );
            await GoAccountModel.insertMany(
              names.map((name, i) => ({
                ...ACCOUNT_DEFAULTS,
                ...(team ? { team } : {}),
                name,
                bulk: true,
                ownerId,
                groupId: group?._id ?? null,
                positions: { GENERAL: positions[i] },
              })),
            );
          }
          return { me: await me(ctx), created: names.length, skipped };
        },
      }),

      updateAccount: t.field({
        type: AccountRef,
        description: "Change some of an account's fields (one cell at a time, or several).",
        args: {
          id: t.arg.id({ required: true }),
          input: t.arg({ type: AccountInput, required: true }),
        },
        resolve: async (_root, { id, input }, ctx) => {
          const account = await ownedAccount(ctx, id);
          const fields = parse(accountPatchSchema, given(input));
          if (fields.favorite === false && account.main) {
            throw badInput("The main account is always a favorite");
          }
          if (fields.name !== undefined) {
            await checkAccountNameFree(account.ownerId, fields.name, account._id);
          }
          // A count that really changes remembers when (hovering its General cell shows it).
          const now = new Date();
          const stamps: Partial<Record<UpdatedAtKey, Date>> = {};
          for (const key of TRACKED_COUNTS) {
            if (fields[key] !== undefined && fields[key] !== (account[key] ?? 0)) {
              stamps[updatedAtKey(key)] = now;
            }
          }
          const updated = await GoAccountModel.findByIdAndUpdate(
            account._id,
            { $set: { ...fields, ...stamps } },
            { returnDocument: "after" },
          ).lean<GoAccountDoc>();
          forget(ctx, account._id);
          return updated!;
        },
      }),

      moveAccount: t.field({
        type: UserRef,
        description:
          "Put an account between two others in its order on one dashboard tab (GENERAL by " +
          "default): `beforeId` is the one directly above it, `afterId` the one directly below " +
          "(neither: the end). Only that tab's order changes. Returns the owner.",
        args: {
          id: t.arg.id({ required: true }),
          beforeId: t.arg.id(),
          afterId: t.arg.id(),
          tab: t.arg({ type: NoteTabEnum, defaultValue: "GENERAL" }),
        },
        resolve: async (_root, { id, beforeId, afterId, tab }, ctx) => {
          const account = await ownedAccount(ctx, id);
          await moveBlock(
            account.ownerId,
            [account._id],
            beforeId,
            afterId,
            (tab ?? "GENERAL") as NoteTab,
          );
          ctx.loaders.accountById.clearAll();
          return me(ctx);
        },
      }),

      setMainAccount: t.field({
        type: UserRef,
        description:
          "Make an account the owner's main account (`main: true`), or stop it being main. " +
          "There's only one: the old main stops being main (it stays a favorite). The new one " +
          "becomes a favorite and moves to the top of the General order. Returns the owner.",
        args: {
          id: t.arg.id({ required: true }),
          main: t.arg.boolean({ required: true }),
        },
        resolve: async (_root, { id, main }, ctx) => {
          const account = await ownedAccount(ctx, id);
          const ownerId = account.ownerId;
          if (!main) {
            await GoAccountModel.updateOne({ _id: account._id }, { $set: { main: false } });
          } else {
            await GoAccountModel.updateMany(
              { ownerId, main: true, _id: { $ne: account._id } },
              { $set: { main: false } },
            );
            await GoAccountModel.updateOne(
              { _id: account._id },
              { $set: { main: true, favorite: true } },
            ).catch((err: { code?: number }) => {
              // Another account was made main at the same moment.
              if (err.code === 11000) throw badInput("Another account just became main: try again");
              throw err;
            });
            const first = (await accountsOf(ownerId))[0];
            if (first && !first._id.equals(account._id)) {
              await moveBlock(ownerId, [account._id], null, first._id.toString(), "GENERAL");
            }
          }
          ctx.loaders.accountById.clearAll();
          return me(ctx);
        },
      }),

      moveAccounts: t.field({
        type: UserRef,
        description:
          "Move several accounts (a group's run) together, side by side in the given order, " +
          "between two others in one tab's order: `beforeId` directly above the block, " +
          "`afterId` directly below (neither: the end). Returns the owner.",
        args: {
          ids: t.arg.idList({ required: true }),
          beforeId: t.arg.id(),
          afterId: t.arg.id(),
          tab: t.arg({ type: NoteTabEnum, defaultValue: "GENERAL" }),
        },
        resolve: async (_root, { ids, beforeId, afterId, tab }, ctx) => {
          const ownerId = requireUserId(ctx);
          if (ids.length === 0) throw badInput("Pick at least one account to move");
          if (new Set(ids).size !== ids.length) throw badInput("An account is listed twice");
          const accounts = await Promise.all(ids.map((id) => ownedAccount(ctx, id)));
          if (ids.includes(beforeId ?? "") || ids.includes(afterId ?? "")) {
            throw badInput("Can't move accounts next to themselves");
          }
          await moveBlock(
            ownerId,
            accounts.map((a) => a._id),
            beforeId,
            afterId,
            (tab ?? "GENERAL") as NoteTab,
          );
          ctx.loaders.accountById.clearAll();
          return me(ctx);
        },
      }),

      createGroup: t.field({
        type: UserRef,
        description: "Add an account group. Returns the owner (with `groups`).",
        args: { input: t.arg({ type: GroupInput, required: true }) },
        resolve: async (_root, { input }, ctx) => {
          const ownerId = requireUserId(ctx);
          const fields = parse(newGroupSchema, groupFields(input));
          await checkRoom(ownerId, { groups: 1 });
          await AccountGroupModel.create({
            ...fields,
            ownerId,
            nameKey: fields.name.toLowerCase(),
          }).catch(rethrowDuplicate);
          return me(ctx);
        },
      }),

      updateGroup: t.field({
        type: GroupRef,
        description: "Change some of a group's fields: name, tags, favorite or color.",
        args: {
          id: t.arg.id({ required: true }),
          input: t.arg({ type: GroupInput, required: true }),
        },
        resolve: async (_root, { id, input }, ctx) => {
          const group = await ownedGroup(ctx, id);
          const fields = parse(groupPatchSchema, groupFields(input));
          const set = fields.name ? { ...fields, nameKey: fields.name.toLowerCase() } : fields;
          const updated = await AccountGroupModel.findByIdAndUpdate(
            group._id,
            { $set: set },
            { returnDocument: "after" },
          )
            .lean<AccountGroupDoc>()
            .catch(rethrowDuplicate);
          return updated!;
        },
      }),

      deleteGroup: t.field({
        type: UserRef,
        description: "Delete a group; its accounts stay, in no group. Returns the owner.",
        args: { id: t.arg.id({ required: true }) },
        resolve: async (_root, { id }, ctx) => {
          const group = await ownedGroup(ctx, id);
          await GoAccountModel.updateMany(
            { ownerId: group.ownerId, groupId: group._id },
            { $set: { groupId: null } },
          );
          await AccountGroupModel.deleteOne({ _id: group._id });
          ctx.loaders.accountById.clearAll();
          return me(ctx);
        },
      }),

      setAccountGroup: t.field({
        type: AccountRef,
        description: "Put an account in one of the owner's groups, or in none (groupId null).",
        args: { accountId: t.arg.id({ required: true }), groupId: t.arg.id() },
        resolve: async (_root, { accountId, groupId }, ctx) => {
          const account = await ownedAccount(ctx, accountId);
          const group = groupId ? await ownedGroup(ctx, groupId) : null;
          const updated = await GoAccountModel.findByIdAndUpdate(
            account._id,
            { $set: { groupId: group?._id ?? null } },
            { returnDocument: "after" },
          ).lean<GoAccountDoc>();
          forget(ctx, account._id);
          return updated!;
        },
      }),

      deleteAccount: t.field({
        type: UserRef,
        description: "Delete an account and everything tracked for it. Returns the owner.",
        args: { id: t.arg.id({ required: true }) },
        resolve: async (_root, { id }, ctx) => {
          const account = await ownedAccount(ctx, id);
          await deleteAccountsAndData(ctx, [account._id]);
          return me(ctx);
        },
      }),

      deleteAccounts: t.field({
        type: UserRef,
        description:
          `Delete several accounts (at most ${DELETE_MANY_MAX}) and everything tracked for ` +
          "them, all or none: any id that isn't the owner's is NOT_FOUND. Returns the owner.",
        args: { ids: t.arg.idList({ required: true }) },
        resolve: async (_root, { ids }, ctx) => {
          const ownerId = requireUserId(ctx);
          const unique = [...new Set(ids.map(String))];
          if (unique.length === 0) throw badInput("Pick at least one account");
          if (unique.length > DELETE_MANY_MAX) {
            throw badInput(`Delete at most ${DELETE_MANY_MAX} accounts at once`);
          }
          const objectIds = unique.map((id) => objectId(id, "Account"));
          const owned = await GoAccountModel.countDocuments({ _id: { $in: objectIds }, ownerId });
          if (owned !== objectIds.length) throw notFound("Account");
          await deleteAccountsAndData(ctx, objectIds);
          return me(ctx);
        },
      }),

      setLucky: t.field({
        type: UserRef,
        description:
          "Mark two of the owner's accounts as lucky friends, or not. Returns the owner.",
        args: {
          accountId: t.arg.id({ required: true }),
          otherAccountId: t.arg.id({ required: true }),
          lucky: t.arg.boolean({ required: true }),
        },
        resolve: async (_root, { accountId, otherAccountId, lucky }, ctx) => {
          const a = await ownedAccount(ctx, accountId);
          const b = await ownedAccount(ctx, otherAccountId);
          if (a._id.equals(b._id)) throw badInput("An account can't be lucky friends with itself");
          const pair = [a._id, b._id].sort((x, y) => x.toString().localeCompare(y.toString()));
          const pairKey = pair.map(String).join(":");
          if (lucky) {
            await LuckyPairModel.updateOne(
              { ownerId: a.ownerId, pairKey },
              { $setOnInsert: { ownerId: a.ownerId, pairKey, accountIds: pair } },
              { upsert: true },
            ).catch((err: { code?: number }) => {
              // Two taps at once both tried to create it: it exists, which is what was asked.
              if (err.code !== 11000) throw err;
            });
          } else {
            await LuckyPairModel.deleteOne({ ownerId: a.ownerId, pairKey });
          }
          return me(ctx);
        },
      }),

      setBattleParty: t.field({
        type: AccountRef,
        description:
          "Replace an account's party for one type (members in order, at most 6) and its rating. " +
          "An empty, unrated party is removed. Returns the account with its parties.",
        args: {
          accountId: t.arg.id({ required: true }),
          type: t.arg({ type: BattlePartyTypeEnum, required: true }),
          members: t.arg({ type: [OwnedPokemonInput], required: true }),
          rating: t.arg({ type: BattleRatingEnum }),
        },
        resolve: async (_root, { accountId, type, members, rating }, ctx) => {
          const account = await ownedAccount(ctx, accountId);
          const party = parse(battlePartySchema, {
            members: members.map(given),
            rating: rating ?? null,
          });
          const filter = { accountId: account._id, type };
          if (party.members.length === 0 && party.rating === null) {
            await BattlePartyModel.deleteOne(filter);
          } else {
            await BattlePartyModel.updateOne(
              filter,
              { $set: party, $setOnInsert: { ownerId: account.ownerId } },
              { upsert: true },
            ).catch(async (err: { code?: number }) => {
              // Two saves at once both tried to create it: write again over the one that won.
              if (err.code !== 11000) throw err;
              await BattlePartyModel.updateOne(filter, { $set: party });
            });
          }
          forget(ctx, account._id);
          return account;
        },
      }),

      setMedalProgress: t.field({
        type: AccountRef,
        description:
          "Set how far an account is on a medal: a count (its tier follows from the targets), " +
          "or with no count (or 0) only a tier. Neither clears it. Legacy 50 takes only a " +
          "count, the level on it (41 to 50). Returns the account.",
        args: {
          accountId: t.arg.id({ required: true }),
          medalKey: t.arg.id({ required: true }),
          progress: t.arg.int(),
          tier: t.arg({ type: MedalTierEnum }),
        },
        resolve: async (_root, { accountId, medalKey, progress, tier }, ctx) => {
          const account = await ownedAccount(ctx, accountId);
          const value = progress == null ? 0 : parse(progressSchema, progress);
          await ownedMedal(account.ownerId, medalKey);
          const filter = { accountId: account._id, medalKey };
          let fields = value
            ? { progress: value, tier: null }
            : tier
              ? { progress: null, tier }
              : null;
          if (isLegacyMedal(medalKey)) {
            const entry = legacyEntry({ progress: value, tier });
            if (!entry) throw badInput("Pick a level from 41 to 50");
            fields = entry.progress ? { progress: entry.progress, tier: null } : null;
          }
          // Every save is an update, even of the same value ("still right") or a clear: the
          // progress's own updatedAt (Mongoose sets it on every update) and the account's.
          if (!fields) await MedalProgressModel.deleteOne(filter);
          else
            await MedalProgressModel.updateOne(
              filter,
              { $set: fields, $setOnInsert: { ownerId: account.ownerId } },
              { upsert: true },
            ).catch(async (err: { code?: number }) => {
              // Two first saves at once both tried to create it: write over the one that won.
              if (err.code !== 11000) throw err;
              await MedalProgressModel.updateOne(filter, { $set: fields });
            });
          const updated = await GoAccountModel.findByIdAndUpdate(
            account._id,
            { $set: { medalsUpdatedAt: new Date() } },
            { returnDocument: "after" },
          ).lean<GoAccountDoc>();
          forget(ctx, account._id);
          return updated ?? account;
        },
      }),

      checkOffMedal: t.field({
        type: CheckOffMedalPayloadRef,
        description:
          "Raise many accounts to a tier on one medal, saving just the tier (a lower count is " +
          "cleared). Legacy 50 takes a level (41 to 50) instead. Accounts already there or " +
          "higher are left as they are, dates and all, so this never lowers one.",
        args: {
          accountIds: t.arg.idList({ required: true }),
          medalKey: t.arg.id({ required: true }),
          tier: t.arg({ type: MedalTierEnum }),
          level: t.arg.int({ description: "Legacy 50 only: the level on it." }),
        },
        resolve: async (_root, { accountIds, medalKey, tier, level }, ctx) => {
          const accounts = await ownedAccounts(ctx, accountIds);
          const ownerId = requireUserId(ctx);
          const medal = await ownedMedal(ownerId, medalKey);
          const to = checkOffEntry(medalKey, { tier, level });
          if (!to) {
            throw badInput(isLegacyMedal(medalKey) ? "Pick a level from 41 to 50" : "Pick a rank");
          }
          const rows = await Promise.all(
            accounts.map(async (account) => {
              const all = await ctx.loaders.medalProgressByAccount.load(account._id.toString());
              const doc = all.find((p) => p.medalKey === medalKey);
              const entry = { progress: doc?.progress ?? null, tier: doc?.tier ?? null };
              return { account, doc, entry };
            }),
          );
          const raised = rows.filter((r) => raisesMedal(medal.targets, r.entry, to));
          if (raised.length === 0) return { accounts: [], previous: [] };
          await MedalProgressModel.bulkWrite(
            raised.map(({ account, doc, entry }) => ({
              // Only while it's still what was just read: one saved at the same moment stands.
              updateOne: doc
                ? { filter: { _id: doc._id, ...entry }, update: { $set: to } }
                : {
                    filter: { accountId: account._id, medalKey },
                    update: { $setOnInsert: { ownerId, ...to } },
                    upsert: true,
                  },
            })),
            { ordered: false },
          ).catch((err: { code?: number }) => {
            if (err.code !== 11000) throw err;
          });
          const medalsUpdatedAt = new Date();
          await GoAccountModel.updateMany(
            { _id: { $in: raised.map((r) => r.account._id) } },
            { $set: { medalsUpdatedAt } },
          );
          for (const { account } of raised) forget(ctx, account._id);
          return {
            accounts: raised.map(({ account }) => ({ ...account, medalsUpdatedAt })),
            previous: raised.map(({ account, doc, entry }) => ({
              accountId: account._id.toString(),
              ...entry,
              updatedAt: doc?.updatedAt ?? null,
              medalsUpdatedAt: account.medalsUpdatedAt ?? null,
            })),
          };
        },
      }),

      restoreMedalProgress: t.field({
        type: [AccountRef],
        description:
          "Undo checkOffMedal: put back what each account had on the medal (its `previous`), with " +
          "when it was saved. Returns the accounts.",
        args: {
          medalKey: t.arg.id({ required: true }),
          previous: t.arg({ type: [PreviousMedalInput], required: true }),
        },
        resolve: async (_root, { medalKey, previous }, ctx) => {
          const accounts = await ownedAccounts(
            ctx,
            previous.map((p) => p.accountId),
          );
          const ownerId = requireUserId(ctx);
          await ownedMedal(ownerId, medalKey);
          const byAccount = new Map(
            previous.map((p) => [objectId(p.accountId, "Account").toString(), p]),
          );
          const now = new Date();
          const rows = accounts.map((account) => {
            const p = byAccount.get(account._id.toString())!;
            const progress = p.progress == null ? null : parse(progressSchema, p.progress) || null;
            let entry = { progress, tier: progress ? null : (p.tier ?? null) };
            if (isLegacyMedal(medalKey)) {
              const legacy = legacyEntry(entry);
              if (!legacy) throw badInput("Pick a level from 41 to 50");
              entry = legacy;
            }
            const [updatedAt, medalsUpdatedAt] = [p.updatedAt, p.medalsUpdatedAt].map((at) =>
              at == null ? null : parse(pastDateSchema, at),
            );
            return { account, entry, updatedAt: updatedAt ?? now, medalsUpdatedAt };
          });
          await MedalProgressModel.bulkWrite(
            rows.map(({ account, entry, updatedAt }) => {
              const filter = { accountId: account._id, medalKey };
              if (!entry.progress && !entry.tier) return { deleteOne: { filter } };
              return {
                updateOne: {
                  filter,
                  update: {
                    $set: { ...entry, updatedAt },
                    $setOnInsert: { ownerId, createdAt: updatedAt },
                  },
                  upsert: true,
                  timestamps: false,
                },
              };
            }),
            { ordered: false },
          );
          await GoAccountModel.bulkWrite(
            rows.map(({ account, medalsUpdatedAt }) => ({
              updateOne: { filter: { _id: account._id }, update: { $set: { medalsUpdatedAt } } },
            })),
          );
          for (const { account } of rows) forget(ctx, account._id);
          return rows.map(({ account, medalsUpdatedAt }) => ({ ...account, medalsUpdatedAt }));
        },
      }),

      saveMedal: t.field({
        type: UserRef,
        description:
          "Without a key, add a medal of the owner's own. With a built-in key, change its " +
          "targets (the built-in name stays). With the key of their own medal, change it. " +
          "Returns the owner.",
        args: {
          key: t.arg.id(),
          input: t.arg({ type: MedalInput, required: true }),
        },
        resolve: async (_root, { key, input }, ctx) => {
          const ownerId = requireUserId(ctx);
          if (key && isLegacyMedal(key)) throw badInput("Legacy 50 has no targets to change");
          if (key && BUILT_IN_KEYS.has(key)) {
            const targets = parse(targetsSchema, input.targets);
            const builtIn = BUILT_IN_MEDALS.find((m) => m.key === key)!;
            if (targets.every((v, i) => v === builtIn.targets[i]))
              await MedalDefinitionModel.deleteOne({ ownerId, key });
            else
              await MedalDefinitionModel.updateOne(
                { ownerId, key },
                { $set: { targets }, $setOnInsert: { custom: false } },
                { upsert: true },
              );
            return me(ctx);
          }
          const fields = parse(customMedalSchema, {
            name: input.name ?? "",
            description: input.description ?? "",
            targets: input.targets,
          });
          if (key) {
            const updated = await MedalDefinitionModel.updateOne(
              { ownerId, key, custom: true },
              { $set: fields },
            );
            if (updated.matchedCount === 0) throw notFound("Medal");
          } else {
            const count = await MedalDefinitionModel.countDocuments({ ownerId, custom: true });
            if (count >= CUSTOM_MEDAL_LIMIT)
              throw badInput(`You can have up to ${CUSTOM_MEDAL_LIMIT} medals of your own`);
            await MedalDefinitionModel.create({
              ...fields,
              ownerId,
              custom: true,
              key: `MY_${new Types.ObjectId().toString()}`,
            });
          }
          return me(ctx);
        },
      }),

      deleteMedal: t.field({
        type: UserRef,
        description:
          "Delete one of the owner's own medals and every account's progress on it, or put a " +
          "built-in medal's targets back. Returns the owner.",
        args: { key: t.arg.id({ required: true }) },
        resolve: async (_root, { key }, ctx) => {
          const ownerId = requireUserId(ctx);
          const medal = await ownedMedal(ownerId, key);
          await MedalDefinitionModel.deleteOne({ ownerId, key });
          if (!medal.builtIn) {
            await MedalProgressModel.deleteMany({ ownerId, medalKey: key });
            ctx.loaders.medalProgressByAccount.clearAll();
          }
          return me(ctx);
        },
      }),

      setUnown: t.field({
        type: AccountRef,
        description:
          "Mark whether an account has one Unown letter of one kind. Returns the account.",
        args: {
          accountId: t.arg.id({ required: true }),
          letter: t.arg.string({ required: true, description: "A–Z, ! or ?" }),
          variant: t.arg({ type: UnownVariantEnum, required: true }),
          has: t.arg.boolean({ required: true }),
        },
        resolve: async (_root, { accountId, letter, variant, has }, ctx) => {
          const account = await ownedAccount(ctx, accountId);
          const l = parse(unownLetterSchema, letter);
          const field = variant.toLowerCase();
          const update = has
            ? { $addToSet: { [field]: l }, $setOnInsert: { ownerId: account.ownerId } }
            : { $pull: { [field]: l } };
          const write = () =>
            UnownModel.updateOne({ accountId: account._id }, update, { upsert: has });
          await write().catch((err: { code?: number }) => {
            // Two first marks at once both tried to create it: mark the one that won.
            if (err.code !== 11000) throw err;
            return write();
          });
          forget(ctx, account._id);
          return account;
        },
      }),

      setRaided: t.field({
        type: SetRaidedPayloadRef,
        description:
          "Check or uncheck a raid boss for an account. A boss that isn't in raids now can be " +
          "checked too, if it's a Pokémon Celadon knows and a kind it can be.",
        args: {
          accountId: t.arg.id({ required: true }),
          key: t.arg.id({ required: true, description: "The boss's key (RaidBoss.key)." }),
          raided: t.arg.boolean({ required: true }),
        },
        resolve: async (_root, { accountId, key, raided }, ctx) => {
          const account = await ownedAccount(ctx, accountId);
          const { boss } = await saveRaided(ctx, [account], key, raided);
          return { account, boss };
        },
      }),

      setRaidedForAccounts: t.field({
        type: SetRaidedForAccountsPayloadRef,
        description:
          "Check or uncheck a raid boss for many accounts at once. Returns the boss and the " +
          "accounts that changed: ones that already had it (or didn't, when unchecking) are left " +
          "out, so unchecking the returned accounts undoes it.",
        args: {
          accountIds: t.arg.idList({ required: true }),
          key: t.arg.id({ required: true, description: "The boss's key (RaidBoss.key)." }),
          raided: t.arg.boolean({ required: true }),
        },
        resolve: async (_root, { accountIds, key, raided }, ctx) => {
          const accounts = await ownedAccounts(ctx, accountIds);
          const { boss, changed } = await saveRaided(ctx, accounts, key, raided);
          return { accounts: changed, boss };
        },
      }),

      addTradeFodder: t.field({
        type: UserRef,
        description:
          "Add a Pokémon an account has to trade. The same Pokémon with the same tags adds to " +
          "that entry's quantity (and adds its note on a new line). `bulk` adds it to the Bulk page instead, " +
          "kept apart from the regular entries. `position` puts a new entry at that place in " +
          "the account's own order (Undo uses it); an entry added to keeps its place. Returns " +
          "the owner.",
        args: {
          accountId: t.arg.id({ required: true }),
          pokemon: t.arg({ type: OwnedPokemonInput, required: true }),
          quantity: t.arg.int({ defaultValue: 1 }),
          note: t.arg.string(),
          bulk: t.arg.boolean({ defaultValue: false }),
          position: t.arg.float(),
        },
        resolve: async (_root, args, ctx) => {
          const account = await ownedAccount(ctx, args.accountId);
          const pokemon = tradePokemon(args.pokemon);
          const quantity = parse(quantitySchema, args.quantity ?? 1);
          const note = parse(tradeNoteSchema, args.note ?? "");
          const bulk = args.bulk ?? false;
          const key = fodderKey(pokemon, bulk);
          if (!(await TradeFodderModel.exists({ accountId: account._id, key }))) {
            await checkRoom(account.ownerId, { outbox: 1 });
          }
          // One update that creates or adds to the entry, capped at the maximum. A pipeline, so
          // it goes through the driver (Mongoose doesn't add timestamps to pipelines).
          const upsert = () =>
            TradeFodderModel.collection.updateOne(
              { accountId: account._id, key },
              [
                {
                  $set: {
                    ownerId: { $ifNull: ["$ownerId", account.ownerId] },
                    pokemon: { $ifNull: ["$pokemon", { $literal: pokemon }] },
                    // joinTradeNotes in the database: one note, or both on separate lines.
                    note: {
                      $let: {
                        vars: { kept: { $ifNull: ["$note", ""] } },
                        in: {
                          $switch: {
                            branches: [
                              { case: { $eq: ["$$kept", ""] }, then: { $literal: note } },
                              {
                                case: { $in: [{ $literal: note }, ["", "$$kept"]] },
                                then: "$$kept",
                              },
                            ],
                            default: {
                              $trim: {
                                input: {
                                  $substrCP: [
                                    { $concat: ["$$kept", "\n", { $literal: note }] },
                                    0,
                                    TRADE_NOTE_MAX,
                                  ],
                                },
                                chars: " \n",
                              },
                            },
                          },
                        },
                      },
                    },
                    bulk: { $literal: bulk },
                    ...(args.position != null && {
                      position: { $ifNull: ["$position", { $literal: args.position }] },
                    }),
                    quantity: {
                      $min: [{ $add: [{ $ifNull: ["$quantity", 0] }, quantity] }, QUANTITY_MAX],
                    },
                    createdAt: { $ifNull: ["$createdAt", "$$NOW"] },
                    updatedAt: "$$NOW",
                  },
                },
              ],
              { upsert: true },
            );
          await upsert().catch((err: { code?: number }) => {
            // Two adds at once both tried to create it: the second adds to the first.
            if (err.code !== 11000) throw err;
            return upsert();
          });
          return me(ctx);
        },
      }),

      updateTradeFodder: t.field({
        type: UserRef,
        description:
          "Change an entry's tags, costume, quantity or note (leave out what stays). Changing the tags to " +
          "match another entry of the same account (and page: regular or bulk) merges the two. " +
          "Returns the owner.",
        args: {
          id: t.arg.id({ required: true }),
          pokemon: t.arg({ type: OwnedPokemonInput }),
          quantity: t.arg.int(),
          note: t.arg.string(),
        },
        resolve: async (_root, args, ctx) => {
          const entry = await ownedFodder(ctx, args.id);
          const $set: Partial<TradeFodderDoc> = {};
          if (args.quantity != null) $set.quantity = parse(quantitySchema, args.quantity);
          if (args.note != null) $set.note = parse(tradeNoteSchema, args.note);
          if (args.pokemon) {
            const pokemon = tradePokemon(args.pokemon);
            // A costume can be put on or changed; any other Pokémon is a new entry.
            if (
              pokemon.pokemonId !== entry.pokemon.pokemonId &&
              !(await isCostumeSwap(ctx, entry.pokemon.pokemonId, pokemon.pokemonId))
            )
              throw badInput("Add a different Pokémon as a new entry");
            $set.pokemon = pokemon;
            $set.key = fodderKey(pokemon, !!entry.bulk);
          }
          const other =
            $set.key && $set.key !== entry.key
              ? await TradeFodderModel.findOne({
                  accountId: entry.accountId,
                  key: $set.key,
                }).lean<TradeFodderDoc>()
              : null;
          if (other) {
            // Same Pokémon and tags as another entry now: fold this one into it.
            const quantity = Math.min(
              other.quantity + ($set.quantity ?? entry.quantity),
              QUANTITY_MAX,
            );
            const note = joinTradeNotes(other.note ?? "", $set.note ?? entry.note ?? "");
            await TradeFodderModel.updateOne({ _id: other._id }, { $set: { quantity, note } });
            await TradeFodderModel.deleteOne({ _id: entry._id });
          } else {
            await TradeFodderModel.updateOne({ _id: entry._id }, { $set });
          }
          return me(ctx);
        },
      }),

      reorderTradeFodder: t.field({
        type: UserRef,
        description:
          "Put Outbox Pokémon (or, with `bulk`, the Bulk page's) in the order of `ids`: each " +
          "account's own order follows the order its entries are listed in (they can be from " +
          "several accounts). Entries of those accounts left out keep their order after the " +
          "listed ones. Returns the owner.",
        args: {
          ids: t.arg.idList({ required: true }),
          bulk: t.arg.boolean({ defaultValue: false }),
        },
        resolve: async (_root, args, ctx) => {
          const ownerId = requireUserId(ctx);
          const ids = args.ids.map(String);
          if (ids.length === 0) throw badInput("Pick at least one Pokémon to move");
          if (new Set(ids).size !== ids.length) throw badInput("Each Pokémon can be listed once");
          const bulk = args.bulk ?? false;
          const objectIds = ids.map((id) => objectId(id, "Trade entry"));
          const listed = await fodderOnPage({ _id: { $in: objectIds }, ownerId }, bulk);
          if (listed.length !== ids.length) throw notFound("Trade entry");
          const byId = new Map(listed.map((e) => [e._id.toString(), e]));
          // The same accounts' other entries go after, in their own order.
          const rest = inOutboxOrder(
            await fodderOnPage(
              {
                accountId: { $in: [...new Set(listed.map((e) => e.accountId))] },
                _id: { $nin: objectIds },
              },
              bulk,
            ),
          );
          const ordered = [...ids.map((id) => byId.get(id)!), ...rest];
          const moves = ordered
            .map((e, i) => ({ e, i }))
            .filter(({ e, i }) => e.position !== i)
            .map(({ e, i }) => ({
              updateOne: { filter: { _id: e._id }, update: { $set: { position: i } } },
            }));
          if (moves.length) await TradeFodderModel.bulkWrite(moves);
          return me(ctx);
        },
      }),

      deleteTradeFodder: t.field({
        type: UserRef,
        args: { id: t.arg.id({ required: true }) },
        resolve: async (_root, { id }, ctx) => {
          const entry = await ownedFodder(ctx, id);
          await TradeFodderModel.deleteOne({ _id: entry._id });
          return me(ctx);
        },
      }),

      addGym: t.field({
        type: UserRef,
        description:
          "Add a gym to one or more accounts (a whole group at once). Accounts that already have " +
          `these coordinates, or ${GYMS_MAX} gyms, are skipped; if every one is, nothing is ` +
          "added and it's refused. Returns the owner.",
        args: {
          accountIds: t.arg.idList({ required: true }),
          input: t.arg({ type: GymInput, required: true }),
        },
        resolve: async (_root, { accountIds, input }, ctx) => {
          const ownerId = requireUserId(ctx);
          const accounts = await ownedAccounts(ctx, accountIds);
          const gym = parse(gymInputSchema, input);
          const key = gymKey(gym.latitude, gym.longitude);
          const ids = accounts.map((a) => a._id);
          const [already, counts] = await Promise.all([
            GymModel.find({ accountId: { $in: ids }, key }, { accountId: 1 }).lean<GymDoc[]>(),
            GymModel.aggregate<{ _id: Types.ObjectId; n: number }>([
              { $match: { accountId: { $in: ids } } },
              { $group: { _id: "$accountId", n: { $sum: 1 } } },
            ]),
          ]);
          const has = new Set(already.map((g) => g.accountId.toString()));
          const full = new Set(counts.filter((c) => c.n >= GYMS_MAX).map((c) => c._id.toString()));
          const adding = accounts.filter(
            (a) => !has.has(a._id.toString()) && !full.has(a._id.toString()),
          );
          if (adding.length === 0) {
            if (accounts.length === 1) {
              throw badInput(
                has.size > 0
                  ? `${accounts[0].name} already has this gym`
                  : `${accounts[0].name} already has ${GYMS_MAX} gyms`,
              );
            }
            throw badInput("Every account already has this gym or is full");
          }
          await GymModel.insertMany(
            adding.map((a) => ({ ownerId, accountId: a._id, key, ...gym })),
            { ordered: false },
          ).catch((err: { code?: number }) => {
            // Added at the same moment by another request: that copy stands.
            if (err.code !== 11000) throw err;
          });
          return me(ctx);
        },
      }),

      updateGym: t.field({
        type: UserRef,
        description: "Change a gym's coordinates, name or time added. Returns the owner.",
        args: {
          id: t.arg.id({ required: true }),
          input: t.arg({ type: GymInput, required: true }),
        },
        resolve: async (_root, { id, input }, ctx) => {
          const entry = await ownedGym(ctx, id);
          const gym = parse(gymInputSchema, input);
          const key = gymKey(gym.latitude, gym.longitude);
          if (
            key !== entry.key &&
            (await GymModel.exists({ accountId: entry.accountId, key, _id: { $ne: entry._id } }))
          ) {
            throw badInput("This account already has a gym there");
          }
          await GymModel.updateOne({ _id: entry._id }, { $set: { key, ...gym } }).catch(
            (err: { code?: number }) => {
              if (err.code === 11000) throw badInput("This account already has a gym there");
              throw err;
            },
          );
          return me(ctx);
        },
      }),

      deleteGym: t.field({
        type: UserRef,
        args: { id: t.arg.id({ required: true }) },
        resolve: async (_root, { id }, ctx) => {
          const gym = await ownedGym(ctx, id);
          await GymModel.deleteOne({ _id: gym._id });
          return me(ctx);
        },
      }),

      addWishlistColumn: t.field({
        type: UserRef,
        description:
          "Add a Pokémon (with tags) to the end of the Wishlist, with `count` boxes per account " +
          "and, if given, its own name, a note and column tags. Returns the owner.",
        args: {
          pokemon: t.arg({ type: OwnedPokemonInput, required: true }),
          count: t.arg.int({ defaultValue: 1 }),
          label: t.arg.string(),
          note: t.arg.string(),
          tagIds: t.arg.idList(),
        },
        resolve: async (_root, args, ctx) => {
          const ownerId = requireUserId(ctx);
          const user = await me(ctx);
          const pokemon = wishPokemon(args.pokemon);
          const count = parse(columnCountSchema, args.count ?? 1);
          const extras = await columnExtras(ownerId, args);
          const columns = await wishlistColumnsOf(ctx, user);
          if (columns.length >= COLUMN_LIMIT)
            throw badInput(`The Wishlist can have at most ${COLUMN_LIMIT} columns`);
          const key = ownedKey(pokemon);
          if (columns.some((c) => c.key === key)) throw duplicateColumn();
          const [position] = positionsAfter(columns.at(-1)?.position ?? null, 1);
          await WishlistColumnModel.create({
            ownerId,
            pokemon,
            key,
            count,
            position,
            ...extras.$set,
          }).catch(rethrowDuplicateAs(duplicateColumn));
          return user;
        },
      }),

      updateWishlistColumn: t.field({
        type: UserRef,
        description:
          "Change a Wishlist column (leave out what stays; an empty `label` or `note` clears " +
          "it). Fewer boxes drop each account's boxes past the new count; a new Pokémon keeps " +
          "every account's boxes. Returns the owner.",
        args: {
          id: t.arg.id({ required: true }),
          count: t.arg.int(),
          pokemon: t.arg({ type: OwnedPokemonInput }),
          label: t.arg.string(),
          note: t.arg.string(),
          tagIds: t.arg.idList(),
        },
        resolve: async (_root, args, ctx) => {
          const column = await ownedColumn(ctx, args.id);
          const { $set, $unset } = await columnExtras(column.ownerId, args);
          const update: Partial<WishlistColumnDoc> = { ...$set };
          if (args.count != null) update.count = parse(columnCountSchema, args.count);
          if (args.pokemon) {
            update.pokemon = wishPokemon(args.pokemon);
            update.key = ownedKey(update.pokemon);
            if (
              update.key !== column.key &&
              (await WishlistColumnModel.exists({ ownerId: column.ownerId, key: update.key }))
            )
              throw duplicateColumn();
          }
          await WishlistColumnModel.updateOne(
            { _id: column._id },
            { $set: update, ...(Object.keys($unset).length ? { $unset } : {}) },
          ).catch(rethrowDuplicateAs(duplicateColumn));
          const n = update.count;
          if (n != null && n < column.count) {
            const marks = await WishlistMarkModel.find({ columnId: column._id }).lean<
              WishlistMarkDoc[]
            >();
            for (const mark of marks) {
              const slots = trimSlots(mark.slots.slice(0, n));
              if (slots.length === 0) await WishlistMarkModel.deleteOne({ _id: mark._id });
              else await WishlistMarkModel.updateOne({ _id: mark._id }, { $set: { slots } });
            }
            ctx.loaders.wishlistByAccount.clearAll();
          }
          return me(ctx);
        },
      }),

      reorderWishlistColumns: t.field({
        type: UserRef,
        description:
          "Put Wishlist columns in the order of `ids`. Without `pageId` it's the main order: " +
          "columns left out go after the listed ones, in their old order. With `pageId` it's " +
          "that page's own order: the listed columns first, then the ones it had placed before. " +
          "Returns the owner.",
        args: { ids: t.arg.idList({ required: true }), pageId: t.arg.id() },
        resolve: async (_root, args, ctx) => {
          const ownerId = requireUserId(ctx);
          const ids = args.ids.map((id) => objectId(String(id), "Wishlist column").toString());
          if (new Set(ids).size !== ids.length) throw badInput("Each column can be listed once");
          const columns = await columnsOf(ownerId);
          const existing = new Set(columns.map((c) => c._id.toString()));
          if (ids.some((id) => !existing.has(id))) throw notFound("Wishlist column");
          if (args.pageId != null) {
            const page = await ownedWishlistPage(ctx, String(args.pageId));
            const order = mergePageOrder(ids, (page.order ?? []).map(String), existing);
            await WishlistPageModel.updateOne(
              { _id: page._id },
              { $set: { order: order.map((id) => new Types.ObjectId(id)) } },
            );
            return me(ctx);
          }
          const listed = new Set(ids);
          const byId = new Map(columns.map((c) => [c._id.toString(), c]));
          const ordered = [
            ...ids.map((id) => byId.get(id)!),
            ...columns.filter((c) => !listed.has(c._id.toString())),
          ];
          const positions = initialPositions(ordered.length);
          const moves = ordered
            .map((c, i) => ({ c, position: positions[i]! }))
            .filter(({ c, position }) => c.position !== position)
            .map(({ c, position }) => ({
              updateOne: { filter: { _id: c._id }, update: { $set: { position } } },
            }));
          if (moves.length) await WishlistColumnModel.bulkWrite(moves);
          return me(ctx);
        },
      }),

      deleteWishlistColumn: t.field({
        type: UserRef,
        description:
          "Remove a Wishlist column and every account's boxes in it (and take it out of every " +
          "page). Returns the owner.",
        args: { id: t.arg.id({ required: true }) },
        resolve: async (_root, { id }, ctx) => {
          const column = await ownedColumn(ctx, id);
          await WishlistMarkModel.deleteMany({ columnId: column._id });
          await WishlistColumnModel.deleteOne({ _id: column._id });
          await WishlistPageModel.updateMany(
            { ownerId: column.ownerId },
            {
              $pull: {
                order: column._id,
                filter: { kind: "COLUMN", value: column._id.toString() },
              },
            },
          );
          ctx.loaders.wishlistByAccount.clearAll();
          return me(ctx);
        },
      }),

      createWishlistTag: t.field({
        type: UserRef,
        description: "Add a Wishlist column tag. Returns the owner, with `wishlistTags`.",
        args: {
          name: t.arg.string({ required: true }),
          color: t.arg.string({ required: true, description: "#rrggbb" }),
        },
        resolve: async (_root, args, ctx) => {
          const ownerId = requireUserId(ctx);
          const name = parse(noteTagNameSchema, args.name);
          const color = parse(hexColorSchema, args.color);
          const tags = await wishlistTagsOf(ownerId);
          if (tags.length >= WISHLIST_TAG_LIMIT)
            throw badInput(`You can have at most ${WISHLIST_TAG_LIMIT} column tags`);
          const nameKey = name.toLowerCase();
          if (tags.some((t) => t.nameKey === nameKey)) throw duplicateWishlistTag(name);
          await WishlistTagModel.create({ ownerId, name, nameKey, color }).catch(
            rethrowDuplicateAs(() => duplicateWishlistTag(name)),
          );
          return me(ctx);
        },
      }),

      updateWishlistTag: t.field({
        type: WishlistTagRef,
        description: "Rename or recolor a Wishlist column tag (leave out what stays).",
        args: {
          id: t.arg.id({ required: true }),
          name: t.arg.string(),
          color: t.arg.string({ description: "#rrggbb" }),
        },
        resolve: async (_root, args, ctx) => {
          const tag = await ownedWishlistTag(ctx, args.id);
          const $set: Partial<WishlistTagDoc> = {};
          if (args.name != null) {
            $set.name = parse(noteTagNameSchema, args.name);
            $set.nameKey = $set.name.toLowerCase();
          }
          if (args.color != null) $set.color = parse(hexColorSchema, args.color);
          await WishlistTagModel.updateOne({ _id: tag._id }, { $set }).catch(
            rethrowDuplicateAs(() => duplicateWishlistTag($set.name ?? tag.name)),
          );
          return { ...tag, ...$set };
        },
      }),

      deleteWishlistTag: t.field({
        type: UserRef,
        description:
          "Delete a Wishlist column tag: it comes off every column and out of every page's " +
          "filter. Returns the owner.",
        args: { id: t.arg.id({ required: true }) },
        resolve: async (_root, { id }, ctx) => {
          const tag = await ownedWishlistTag(ctx, id);
          await WishlistTagModel.deleteOne({ _id: tag._id });
          await WishlistColumnModel.updateMany(
            { ownerId: tag.ownerId, tagIds: tag._id },
            { $pull: { tagIds: tag._id } },
          );
          await WishlistPageModel.updateMany(
            { ownerId: tag.ownerId },
            { $pull: { filter: { kind: "TAG", value: tag._id.toString() } } },
          );
          return me(ctx);
        },
      }),

      createWishlistPage: t.field({
        type: WishlistPagePayloadRef,
        description: "Add a Wishlist page: a name and a filter of columns.",
        args: {
          name: t.arg.string({ required: true }),
          filter: t.arg({ type: [WishlistFilterChipInput], required: true }),
        },
        resolve: async (_root, args, ctx) => {
          const ownerId = requireUserId(ctx);
          const name = parse(wishlistPageNameSchema, args.name);
          const filter = await wishlistFilter(ownerId, args.filter);
          if ((await WishlistPageModel.countDocuments({ ownerId })) >= WISHLIST_PAGE_LIMIT)
            throw badInput(`You can have at most ${WISHLIST_PAGE_LIMIT} Wishlist pages`);
          const created = await WishlistPageModel.create({
            ownerId,
            name,
            nameKey: name.toLowerCase(),
            filter,
            order: [],
          }).catch(rethrowDuplicateAs(() => duplicatePageName(name)));
          const page = await ownedWishlistPage(ctx, created._id.toString());
          return { page, me: await me(ctx) };
        },
      }),

      updateWishlistPage: t.field({
        type: WishlistPageRef,
        description: "Rename a Wishlist page or change its filter (leave out what stays).",
        args: {
          id: t.arg.id({ required: true }),
          name: t.arg.string(),
          filter: t.arg({ type: [WishlistFilterChipInput] }),
        },
        resolve: async (_root, args, ctx) => {
          const page = await ownedWishlistPage(ctx, args.id);
          const $set: Partial<WishlistPageDoc> = {};
          if (args.name != null) {
            $set.name = parse(wishlistPageNameSchema, args.name);
            $set.nameKey = $set.name.toLowerCase();
          }
          if (args.filter != null) $set.filter = await wishlistFilter(page.ownerId, args.filter);
          await WishlistPageModel.updateOne({ _id: page._id }, { $set }).catch(
            rethrowDuplicateAs(() => duplicatePageName($set.name ?? page.name)),
          );
          return { ...page, ...$set };
        },
      }),

      deleteWishlistPage: t.field({
        type: UserRef,
        description: "Delete a Wishlist page (its columns stay). Returns the owner.",
        args: { id: t.arg.id({ required: true }) },
        resolve: async (_root, { id }, ctx) => {
          const page = await ownedWishlistPage(ctx, id);
          await WishlistPageModel.deleteOne({ _id: page._id });
          return me(ctx);
        },
      }),

      setWishlistSlot: t.field({
        type: AccountRef,
        description:
          "Set one of an account's boxes in a Wishlist column (`index` from 0). Returns the " +
          "account.",
        args: {
          accountId: t.arg.id({ required: true }),
          columnId: t.arg.id({ required: true }),
          index: t.arg.int({ required: true }),
          state: t.arg({ type: WishStateEnum, required: true }),
        },
        resolve: async (_root, { accountId, columnId, index, state }, ctx) => {
          const account = await ownedAccount(ctx, accountId);
          const column = await ownedColumn(ctx, columnId);
          if (!Number.isInteger(index) || index < 0 || index >= column.count)
            throw badInput(`Pick a box from 1 to ${column.count}`);
          const filter = { accountId: account._id, columnId: column._id };
          const mark = await WishlistMarkModel.findOne(filter).lean<WishlistMarkDoc>();
          const slots = slotsOf(mark?.slots, column.count);
          slots[index] = state;
          const saved = trimSlots(slots);
          if (saved.length === 0) {
            await WishlistMarkModel.deleteOne(filter);
          } else {
            const write = () =>
              WishlistMarkModel.updateOne(
                filter,
                { $set: { slots: saved }, $setOnInsert: { ownerId: account.ownerId } },
                { upsert: true },
              );
            await write().catch((err: { code?: number }) => {
              // Two first marks at once both tried to create it: write over the one that won.
              if (err.code !== 11000) throw err;
              return write();
            });
          }
          forget(ctx, account._id);
          return account;
        },
      }),

      createNote: t.field({
        type: NotePayloadRef,
        args: {
          accountId: t.arg.id({ required: true }),
          tab: t.arg({ type: NoteTabEnum, required: true }),
          text: t.arg.string({ required: true }),
          priority: t.arg({ type: NotePriorityEnum }),
          tagIds: t.arg.idList(),
          dueAt: t.arg.string({ description: "When it should be finished by (ISO time)." }),
          ownedPokemonId: t.arg.string({
            description:
              "Attach this note to one Pokémon instead of the whole tab (a Battle note with a " +
              "subTab: the Pokémon's party type).",
          }),
          subTab: t.arg.string({
            description: "The part of the tab it's on: a party type on BATTLE, BULK on TRADE.",
          }),
        },
        resolve: async (_root, args, ctx) => {
          const account = await ownedAccount(ctx, args.accountId);
          const text = parse(noteTextSchema, args.text);
          const tagIds = args.tagIds ? await ownedTagIds(ctx, args.tagIds) : [];
          const dueAt = args.dueAt ? parse(dueAtSchema, args.dueAt) : null;
          const { subTab, ownedPokemonId } = noteLocation(
            args.tab,
            args.subTab ?? null,
            args.ownedPokemonId ?? null,
          );
          await checkRoom(account.ownerId, { notes: 1 });
          await NoteModel.create({
            ownerId: account.ownerId,
            accountId: account._id,
            tab: args.tab,
            text,
            priority: (args.priority ?? "NORMAL") as NotePriority,
            tagIds,
            dueAt,
            ownedPokemonId,
            subTab,
          });
          forget(ctx, account._id);
          return { account, me: await me(ctx) };
        },
      }),

      updateNote: t.field({
        type: NotePayloadRef,
        description:
          "Change a note's text, priority, tags, due date, tab, sub-tab, Pokémon or done state " +
          "(leave out what stays; send dueAt null to clear it). A new tab drops the sub-tab and " +
          "Pokémon unless new ones are sent; a new sub-tab drops the Pokémon likewise. The " +
          "Pokémon must be in the account's party of the sub-tab's type.",
        args: {
          id: t.arg.id({ required: true }),
          text: t.arg.string(),
          priority: t.arg({ type: NotePriorityEnum }),
          tagIds: t.arg.idList(),
          dueAt: t.arg.string(),
          tab: t.arg({ type: NoteTabEnum }),
          subTab: t.arg.string(),
          ownedPokemonId: t.arg.string(),
          done: t.arg.boolean(),
        },
        resolve: async (_root, args, ctx) => {
          const { id, text, priority, tagIds, tab, done } = args;
          const note = await ownedNote(ctx, id);
          const $set: Partial<NoteDoc> = {};
          if (text != null) $set.text = parse(noteTextSchema, text);
          if (priority != null) $set.priority = priority;
          if (tagIds != null) $set.tagIds = await ownedTagIds(ctx, tagIds);
          if ("dueAt" in args) $set.dueAt = args.dueAt ? parse(dueAtSchema, args.dueAt) : null;
          const newTab = tab != null && tab !== note.tab;
          const subTabSent = "subTab" in args;
          if (newTab || subTabSent || "ownedPokemonId" in args) {
            const nextTab = tab ?? note.tab;
            const subTab = subTabSent
              ? (args.subTab ?? null)
              : newTab
                ? null
                : (note.subTab ?? null);
            const pokemonId =
              "ownedPokemonId" in args
                ? (args.ownedPokemonId ?? null)
                : newTab || subTabSent
                  ? null
                  : note.ownedPokemonId;
            const next = noteLocation(nextTab, subTab, pokemonId);
            if (next.ownedPokemonId) {
              const inParty = await BattlePartyModel.exists({
                accountId: note.accountId,
                type: next.subTab as PartyType,
                "members.id": next.ownedPokemonId,
              });
              if (!inParty) throw badInput("That Pokémon isn't in this party");
            }
            $set.tab = nextTab;
            $set.subTab = next.subTab;
            $set.ownedPokemonId = next.ownedPokemonId;
          }
          if (done != null) $set.done = parse(z.boolean(), done);
          // Done notes leave Currently Working On.
          if ($set.done) $set.pin = null;
          await NoteModel.updateOne({ _id: note._id }, { $set });
          forget(ctx, note.accountId);
          const account = await ownedAccount(ctx, note.accountId.toString());
          return { account, me: await me(ctx) };
        },
      }),

      createNoteTag: t.field({
        type: UserRef,
        description: "Add a note tag. Returns the owner, with `noteTags`.",
        args: {
          name: t.arg.string({ required: true }),
          color: t.arg.string({ required: true, description: "#rrggbb" }),
        },
        resolve: async (_root, args, ctx) => {
          const ownerId = requireUserId(ctx);
          const name = parse(noteTagNameSchema, args.name);
          const color = parse(hexColorSchema, args.color);
          const tags = await ctx.loaders.noteTagsByOwner.load(ownerId.toString());
          if (tags.length >= NOTE_TAG_LIMIT) {
            throw badInput(`You can have at most ${NOTE_TAG_LIMIT} tags`);
          }
          if (tags.some((t) => t.nameKey === name.toLowerCase())) throw duplicateTagName(name);
          await NoteTagModel.create({ ownerId, name, nameKey: name.toLowerCase(), color }).catch(
            rethrowDuplicateTag(name),
          );
          ctx.loaders.noteTagsByOwner.clear(ownerId.toString());
          return me(ctx);
        },
      }),

      updateNoteTag: t.field({
        type: NoteTagRef,
        description: "Rename or recolor a note tag (leave out what stays).",
        args: {
          id: t.arg.id({ required: true }),
          name: t.arg.string(),
          color: t.arg.string({ description: "#rrggbb" }),
        },
        resolve: async (_root, args, ctx) => {
          const tag = await ownedTag(ctx, args.id);
          const $set: Partial<NoteTagDoc> = {};
          if (args.name != null) {
            $set.name = parse(noteTagNameSchema, args.name);
            $set.nameKey = $set.name.toLowerCase();
          }
          if (args.color != null) $set.color = parse(hexColorSchema, args.color);
          await NoteTagModel.updateOne({ _id: tag._id }, { $set }).catch(
            rethrowDuplicateTag($set.name ?? tag.name),
          );
          ctx.loaders.noteTagsByOwner.clear(tag.ownerId.toString());
          return { ...tag, ...$set };
        },
      }),

      updateHomeSettings: t.field({
        type: UserRef,
        description:
          "Save what Home leaves out by default (each list replaces the saved one). Tag ids " +
          "that aren't the owner's are dropped. Returns the owner, with `homeSettings`.",
        args: {
          hiddenSections: t.arg({ type: [HomeSectionEnum], required: true }),
          hiddenTabs: t.arg({ type: [NoteTabEnum], required: true }),
          hiddenTagIds: t.arg.idList({ required: true }),
        },
        resolve: async (_root, args, ctx) => {
          const ownerId = requireUserId(ctx);
          const settings = parse(homeSettingsSchema, args);
          const tags = await ctx.loaders.noteTagsByOwner.load(ownerId.toString());
          const owned = new Set(tags.map((t) => t._id.toString()));
          const hiddenTagIds = settings.hiddenTagIds
            .filter((id) => owned.has(id))
            .map((id) => new Types.ObjectId(id));
          await UserModel.updateOne(
            { _id: ownerId },
            { $set: { homeSettings: { ...settings, hiddenTagIds } } },
          );
          return me(ctx);
        },
      }),

      deleteNoteTag: t.field({
        type: UserRef,
        description: "Delete a note tag and take it off every note (and Home). Returns the owner.",
        args: { id: t.arg.id({ required: true }) },
        resolve: async (_root, { id }, ctx) => {
          const tag = await ownedTag(ctx, id);
          await NoteTagModel.deleteOne({ _id: tag._id });
          await NoteModel.updateMany(
            { ownerId: tag.ownerId, tagIds: tag._id },
            { $pull: { tagIds: tag._id } },
          );
          await UserModel.updateOne(
            { _id: tag.ownerId, "homeSettings.hiddenTagIds": tag._id },
            { $pull: { "homeSettings.hiddenTagIds": tag._id } },
          );
          await UserModel.updateOne(
            { _id: tag.ownerId, "workingOnBoards.tagIds": tag._id },
            { $pull: { "workingOnBoards.$[].tagIds": tag._id } },
          );
          ctx.loaders.noteTagsByOwner.clear(tag.ownerId.toString());
          return me(ctx);
        },
      }),

      pinNote: t.field({
        type: NotePayloadRef,
        description:
          "Pin an open note to a Currently Working On board (default: the first), or move it " +
          "there: `beforeId` is the pinned note directly above it, `afterId` the one directly " +
          "below; neither puts it at the top.",
        args: {
          id: t.arg.id({ required: true }),
          boardId: t.arg.id(),
          beforeId: t.arg.id(),
          afterId: t.arg.id(),
        },
        resolve: async (_root, args, ctx) => {
          const ownerId = requireUserId(ctx);
          const note = await ownedNote(ctx, args.id);
          if (note.done) throw badInput("Done notes can't be pinned");
          const boards = await boardsOf(ownerId);
          const board = args.boardId ? ownedBoard(boards, args.boardId) : boards[0]!;
          const siblings = await pinnedOn(ownerId, board._id, note._id);
          const index =
            args.beforeId || args.afterId ? insertIndex(siblings, args.beforeId, args.afterId) : 0;
          if (index === -1) throw badInput("Can't pin next to a note that isn't on that board");
          const plan = planInsert(siblings, index);
          await NoteModel.bulkWrite([
            ...plan.rebalance.map((r) => ({
              updateOne: {
                filter: { _id: r.id },
                update: { $set: { "pin.position": r.position } },
              },
            })),
            {
              updateOne: {
                filter: { _id: note._id },
                update: { $set: { pin: { boardId: board._id, position: plan.position } } },
              },
            },
          ]);
          forget(ctx, note.accountId);
          const account = await ownedAccount(ctx, note.accountId.toString());
          return { account, me: await me(ctx) };
        },
      }),

      unpinNote: t.field({
        type: NotePayloadRef,
        description: "Take a note off Currently Working On.",
        args: { id: t.arg.id({ required: true }) },
        resolve: async (_root, { id }, ctx) => {
          const note = await ownedNote(ctx, id);
          await NoteModel.updateOne({ _id: note._id }, { $set: { pin: null } });
          forget(ctx, note.accountId);
          const account = await ownedAccount(ctx, note.accountId.toString());
          return { account, me: await me(ctx) };
        },
      }),

      createWorkingOnBoard: t.field({
        type: UserRef,
        description: "Add a Currently Working On board at the end. Returns the owner.",
        args: { input: t.arg({ type: WorkingOnBoardInput, required: true }) },
        resolve: async (_root, { input }, ctx) => {
          const ownerId = requireUserId(ctx);
          const fields = await boardFields(ctx, input);
          const boards = await boardsOf(ownerId);
          if (boards.length >= WORKING_ON_BOARD_LIMIT) {
            throw badInput(`You can have at most ${WORKING_ON_BOARD_LIMIT} boards`);
          }
          await UserModel.updateOne(
            { _id: ownerId },
            { $push: { workingOnBoards: { _id: new Types.ObjectId(), ...fields } } },
          );
          return me(ctx);
        },
      }),

      updateWorkingOnBoard: t.field({
        type: UserRef,
        description: "Change a board's name and filter (both replaced). Returns the owner.",
        args: {
          id: t.arg.id({ required: true }),
          input: t.arg({ type: WorkingOnBoardInput, required: true }),
        },
        resolve: async (_root, { id, input }, ctx) => {
          const ownerId = requireUserId(ctx);
          const board = ownedBoard(await boardsOf(ownerId), id);
          const fields = await boardFields(ctx, input);
          await UserModel.updateOne(
            { _id: ownerId, "workingOnBoards._id": board._id },
            {
              $set: Object.fromEntries(
                Object.entries(fields).map(([k, v]) => [`workingOnBoards.$.${k}`, v]),
              ),
            },
          );
          return me(ctx);
        },
      }),

      setWorkingOnBoardOrder: t.field({
        type: UserRef,
        description: "Put the boards in this order (every board's id, once). Returns the owner.",
        args: { ids: t.arg.idList({ required: true }) },
        resolve: async (_root, { ids }, ctx) => {
          const ownerId = requireUserId(ctx);
          const boards = await boardsOf(ownerId);
          const ordered = ids.map((id) => ownedBoard(boards, id));
          if (new Set(ordered).size !== boards.length || ordered.length !== boards.length) {
            throw badInput("Send every board once");
          }
          await UserModel.updateOne({ _id: ownerId }, { $set: { workingOnBoards: ordered } });
          return me(ctx);
        },
      }),

      deleteWorkingOnBoard: t.field({
        type: UserRef,
        description:
          "Delete a board; its pinned notes move to the end of the first board left. The last " +
          "board can't be deleted. Returns the owner.",
        args: { id: t.arg.id({ required: true }) },
        resolve: async (_root, { id }, ctx) => {
          const ownerId = requireUserId(ctx);
          const boards = await boardsOf(ownerId);
          const board = ownedBoard(boards, id);
          const to = boards.find((b) => b !== board);
          if (!to) throw badInput("Keep at least one board");
          const moving = await pinnedOn(ownerId, board._id);
          if (moving.length > 0) {
            const last = (await pinnedOn(ownerId, to._id)).at(-1)?.position ?? null;
            const positions = positionsAfter(last, moving.length);
            await NoteModel.bulkWrite(
              moving.map((n, i) => ({
                updateOne: {
                  filter: { _id: n.id },
                  update: { $set: { pin: { boardId: to._id, position: positions[i]! } } },
                },
              })),
            );
          }
          await UserModel.updateOne(
            { _id: ownerId },
            { $pull: { workingOnBoards: { _id: board._id } } },
          );
          return me(ctx);
        },
      }),

      deleteNote: t.field({
        type: NotePayloadRef,
        args: { id: t.arg.id({ required: true }) },
        resolve: async (_root, { id }, ctx) => {
          const note = await ownedNote(ctx, id);
          await NoteModel.deleteOne({ _id: note._id });
          forget(ctx, note.accountId);
          const account = await ownedAccount(ctx, note.accountId.toString());
          return { account, me: await me(ctx) };
        },
      }),
    }),
  });

  return lexicographicSortSchema(builder.toSchema());
}

export const schema = buildSchema();
