import mongoose, { Schema, type Model, type Types } from "mongoose";
import { BATTLE_RATINGS, PARTY_TYPES, type BattleRating, type PartyType } from "../../lib/battle";
import { OWNED_POKEMON_FLAGS, type OwnedPokemon } from "../../lib/owned-pokemon";
import type { PokemonEntry } from "../../lib/pokemon";
import { NOTE_PRIORITIES, NOTE_TABS, type NotePriority, type NoteTab } from "../../lib/notes";
import { GROUP_COLORS, type GroupColor } from "../../lib/groups";
import { TEAMS, type Team } from "../../lib/teams";
import { UNOWN_VARIANTS, type UnownVariant } from "../../lib/unown";
import { WISH_STATES, WISHLIST_FILTER_KINDS, type WishState } from "../../lib/wishlist";
import { MEDAL_TIERS, type MedalTargets, type MedalTier } from "../../lib/medals";
import { HOME_SECTIONS, type HomeSection } from "../../lib/home";
import type { FeedBoss } from "../raids/parse";

// Explicit interfaces: Mongoose's InferSchemaType is slow enough to exhaust tsc's memory.
type Timestamps = { createdAt: Date; updatedAt: Date };
const { ObjectId } = Schema.Types;

export interface UserDoc extends Timestamps {
  _id: Types.ObjectId;
  email: string;
  name: string | null;
  /** Their Google photo from when the account was created (null: initials). */
  image: string | null;
  /** scrypt hash for email-and-password sign-in (see auth/passwords.ts); missing if none set. */
  passwordHash?: string | null;
  /**
   * When the email was confirmed. Null for an email-and-password sign-up that hasn't confirmed
   * yet. Missing for accounts that came through Google or the dev login, which count as
   * confirmed (see isEmailVerified).
   */
  emailVerifiedAt?: Date | null;
  /** Bumped to sign out existing sessions (password changes, a verified takeover). */
  sessionVersion?: number;
  /** How they've signed in: "google", "password" (and "dev" in development). */
  signInMethods?: string[];
  /** Whether their Wishlist has been given its default columns (only ever once). */
  wishlistSeeded?: boolean;
  /** True when Create Account's honeypot was filled in (src/lib/honeypot.ts): likely a bot. */
  signUpHoneypot?: boolean;
  /** Whether they've been given the default note tags, and their notes' old categories turned
   * into tags (only ever once). */
  noteTagsSeeded?: boolean;
  /** What Home leaves out by default (missing: everything shows). */
  homeSettings?: {
    hiddenSections: HomeSection[];
    hiddenTabs: NoteTab[];
    hiddenTagIds: Types.ObjectId[];
  } | null;
  /** Home's Currently Working On boards, in order (missing: not seeded yet, see boardsOf). */
  workingOnBoards?: WorkingOnBoardDoc[];
}

/** One board of Currently Working On: a name and an optional filter (see src/lib/working-on.ts). */
export interface WorkingOnBoardDoc {
  _id: Types.ObjectId;
  name: string;
  tagIds: Types.ObjectId[];
  tabs: NoteTab[];
  accountIds: Types.ObjectId[];
  highOnly: boolean;
}

/** Whether a user's email is confirmed: only an explicit null means it isn't. */
export const isEmailVerified = (u: Pick<UserDoc, "emailVerifiedAt">) => u.emailVerifiedAt !== null;

export const EMAIL_TOKEN_KINDS = ["verify", "password"] as const;
export type EmailTokenKind = (typeof EMAIL_TOKEN_KINDS)[number];

/** A link emailed to confirm an address or set a password. Only the token's hash is stored. */
export interface EmailTokenDoc extends Timestamps {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  kind: EmailTokenKind;
  tokenHash: string;
  expiresAt: Date;
}

/**
 * Wrong passwords for one email within a window; enough of them pause password sign-in for that
 * email until the window ends (see checkPassword). Removed once expired.
 */
export interface SignInFailureDoc {
  _id: Types.ObjectId;
  email: string;
  count: number;
  expiresAt: Date;
}

/** How many times one key (e.g. "signUp:<ip>") was used in its window (see hitLimit). */
export interface RateLimitDoc {
  _id: Types.ObjectId;
  key: string;
  count: number;
  expiresAt: Date;
}

/** One Pokémon GO account the user tracks. Private to its owner. */
export interface GoAccountDoc extends Timestamps {
  _id: Types.ObjectId;
  ownerId: Types.ObjectId;
  /** Trainer name (or any label the owner prefers). */
  name: string;
  team: Team;
  level: number;
  /** 12 digits, or "" when not entered. Shown as "1234 5678 9012". */
  friendCode: string;
  /** Uppercase letters and digits, or "". */
  referralCode: string;
  raidPasses: number;
  remoteRaidPasses: number;
  maxParticles: number;
  /** PokéCoins. Missing on accounts saved before coins were tracked (read as 0). */
  coins?: number;
  /** Rare Candy and Rare Candy XL. Missing on accounts saved before they were tracked (read as 0). */
  rareCandy?: number;
  rareCandyXl?: number;
  /** When each count last changed (set by the server when a save changes it), or null/missing
   * if it never has. */
  raidPassesUpdatedAt?: Date | null;
  remoteRaidPassesUpdatedAt?: Date | null;
  maxParticlesUpdatedAt?: Date | null;
  coinsUpdatedAt?: Date | null;
  /** When any of its medal progress was last saved (even unchanged or cleared), or null/missing
   * if it never has. Each medal's own time is its MedalProgressDoc's `updatedAt`. */
  medalsUpdatedAt?: Date | null;
  rareCandyUpdatedAt?: Date | null;
  rareCandyXlUpdatedAt?: Date | null;
  /** Fractional-index key for the owner's order (src/lib/position.ts) on each dashboard tab,
   * so dragging on one tab doesn't reorder the others. Unset until the account is dragged on
   * that tab; GENERAL is always set and is what every other tab falls back to until then. */
  positions: Partial<Record<NoteTab, string>>;
  /** The owner's group this account is in (at most one), or null. */
  groupId?: Types.ObjectId | null;
  /** A throwaway "bulk" account: hidden on every page unless its Show bulk accounts toggle is on. */
  bulk: boolean;
  /** Starred by the owner: Favorites Only keeps it. The main account is always a favorite. */
  favorite: boolean;
  /** The owner's main account (at most one per owner): the Outbox marks its lucky friends. */
  main: boolean;
}

/** A named group of the owner's accounts (src/lib/groups.ts). Private to its owner. */
export interface AccountGroupDoc extends Timestamps {
  _id: Types.ObjectId;
  ownerId: Types.ObjectId;
  name: string;
  /** Lowercase name, unique per owner, so "Alts" and "alts" can't both exist. */
  nameKey: string;
  tags: string[];
  favorite: boolean;
  /** A picked box color, or null for the default (team or neutral). */
  color: GroupColor | null;
}

/** A note on one account, for one dashboard tab. Private to the account's owner. */
export interface NoteDoc extends Timestamps {
  _id: Types.ObjectId;
  ownerId: Types.ObjectId;
  accountId: Types.ObjectId;
  tab: NoteTab;
  text: string;
  priority: NotePriority;
  /** The owner's tags on it (NoteTagDoc ids). Missing on notes saved before tags. */
  tagIds?: Types.ObjectId[];
  /** When it should be finished by, or null. */
  dueAt?: Date | null;
  /** The old fixed category, only on notes saved before tags; turned into a tag and removed the
   * first time the owner's tags load (see noteTagsOf). */
  category?: string;
  done: boolean;
  /** The one Pokémon this note is about (its own stable id, not its species), or null for a
   * note on the whole account/tab. */
  ownedPokemonId: string | null;
  /** The part of its tab it's on (NOTE_SUB_TABS: a party type, or BULK), or null/missing for the
   * tab itself. Battle notes on one Pokémon saved before this have none: their party's type is
   * worked out when read (Note.subTab). */
  subTab?: string | null;
  /** The Currently Working On board it's pinned to and its place there; null/missing: not
   * pinned. Marking it done unpins it. */
  pin?: { boardId: Types.ObjectId; position: string } | null;
}

/** One of the owner's note tags: a name and a chip color. Private to its owner. */
export interface NoteTagDoc extends Timestamps {
  _id: Types.ObjectId;
  ownerId: Types.ObjectId;
  name: string;
  /** Lowercase name, unique per owner, so "Trade" and "trade" can't both exist. */
  nameKey: string;
  /** #rrggbb */
  color: string;
}

/**
 * The Pokémon list fetched from pokemon-go-api, saved so every server instance can use it without
 * waking the API (see src/server/pokemon/index.ts). One document, `_id: CACHE_ID`.
 */
export interface PokemonCacheDoc {
  _id: string;
  /** When the API was last asked, whether or not it had anything new. */
  fetchedAt: Date;
  entries: PokemonEntry[];
  /** `listHash(entries)`: whether this is the list a server already has. */
  hash?: string | null;
  /** The API's own version of this list (its ETag), to ask whether there's a newer one. */
  etag?: string | null;
}

/**
 * The raid bosses last fetched from pokemon-go-api, shared by every server instance (see
 * src/server/raids/index.ts). One document, `_id: RAID_CACHE_ID`.
 */
export interface RaidBossCacheDoc {
  _id: string;
  fetchedAt: Date;
  bosses: FeedBoss[];
}

/**
 * A raid boss one account has beaten (Rising Star Tracker). One per account and boss (`key`, see
 * src/lib/raids.ts); unchecking it removes the document.
 */
export interface RaidedBossDoc {
  _id: Types.ObjectId;
  ownerId: Types.ObjectId;
  accountId: Types.ObjectId;
  key: string;
  /** Its name when it was checked, for a boss the Pokémon list doesn't have. */
  name: string;
  createdAt: Date;
}

/**
 * Two of the owner's accounts that are lucky friends (a document exists only while they are).
 * `accountIds` is the pair sorted, and `pairKey` ("<id>:<id>") makes each pair unique.
 */
export interface LuckyPairDoc {
  _id: Types.ObjectId;
  ownerId: Types.ObjectId;
  accountIds: [Types.ObjectId, Types.ObjectId];
  pairKey: string;
  createdAt: Date;
}

/**
 * One account's party of attackers for one type (at most one per account and type). Removed when
 * it's emptied and has no rating, so a missing party and an empty one look the same.
 */
export interface BattlePartyDoc extends Timestamps {
  _id: Types.ObjectId;
  ownerId: Types.ObjectId;
  accountId: Types.ObjectId;
  type: PartyType;
  members: OwnedPokemon[];
  rating: BattleRating | null;
}

/**
 * A Pokémon one account has to trade. One per account and Pokémon-with-tags (`key`, see
 * fodderKey): adding the same one again adds to `quantity`. Bulk ones (`bulk`) are only on the
 * Outbox's Bulk page; their key starts "bulk|", so one can sit beside the same regular entry.
 */
export interface TradeFodderDoc extends Timestamps {
  _id: Types.ObjectId;
  ownerId: Types.ObjectId;
  accountId: Types.ObjectId;
  pokemon: OwnedPokemon;
  key: string;
  quantity: number;
  note: string;
  /** Missing on entries saved before the Bulk page: those are regular. */
  bulk?: boolean;
  /**
   * Its place in the account's own order (0, 1, 2…), set when that account's Pokémon are dragged
   * (`reorderTradeFodder`). Missing until then, and on entries added since: those come after,
   * oldest first.
   */
  position?: number;
}

/**
 * A gym where one account has a Pokémon (src/lib/gyms.ts): its coordinates, an optional name and
 * when the Pokémon went in. One per account and coordinates (`key`, see gymKey).
 */
export interface GymDoc extends Timestamps {
  _id: Types.ObjectId;
  ownerId: Types.ObjectId;
  accountId: Types.ObjectId;
  latitude: number;
  longitude: number;
  key: string;
  name: string;
  addedAt: Date;
}

/**
 * One Wishlist column: a Pokémon (with tags, no details) and how many of it each account should
 * have. Unique per owner and Pokémon-with-tags (`key`, see ownedKey); ordered by `position`.
 */
export interface WishlistColumnDoc extends Timestamps {
  _id: Types.ObjectId;
  ownerId: Types.ObjectId;
  pokemon: OwnedPokemon;
  key: string;
  count: number;
  position: string;
  /** The owner's column tags on it (WishlistTagDoc ids). Missing on columns saved before tags. */
  tagIds?: Types.ObjectId[];
  /** A name of the owner's own, shown instead of the Pokémon's. */
  label?: string;
  /** A short note, shown on hover. */
  note?: string;
}

/** One of the owner's Wishlist column tags (Legendary…): a name and a chip color. */
export interface WishlistTagDoc extends Timestamps {
  _id: Types.ObjectId;
  ownerId: Types.ObjectId;
  name: string;
  nameKey: string;
  color: string;
}

/** One part of a Wishlist page's filter (src/lib/wishlist.ts, WISHLIST_FILTER_KINDS). */
export interface WishlistFilterChipDoc {
  kind: "TAG" | "FLAG" | "COLUMN" | "TEXT";
  value: string;
}

/**
 * A Wishlist page: a saved filter of columns with its own name and column order (`order`: column
 * ids; columns it doesn't list go after, in the main order).
 */
export interface WishlistPageDoc extends Timestamps {
  _id: Types.ObjectId;
  ownerId: Types.ObjectId;
  name: string;
  nameKey: string;
  filter: WishlistFilterChipDoc[];
  order: Types.ObjectId[];
}

/**
 * One account's boxes in one Wishlist column (src/lib/wishlist.ts). Missing slots are Needs; the
 * document is removed when every box is Needs again.
 */
export interface WishlistMarkDoc extends Timestamps {
  _id: Types.ObjectId;
  ownerId: Types.ObjectId;
  accountId: Types.ObjectId;
  columnId: Types.ObjectId;
  slots: WishState[];
}

/**
 * Which Unown letters one account has, a list per kind (normal, shiny, lucky, XXL, XXS). At most
 * one per account, created on the first mark.
 */
export interface UnownDoc extends Timestamps, Record<UnownVariant, string[]> {
  _id: Types.ObjectId;
  ownerId: Types.ObjectId;
  accountId: Types.ObjectId;
}

/**
 * The owner's own version of a medal: new targets for a built-in one (`custom` false, keyed by
 * the built-in key), or a medal of their own (`custom` true, key "MY_<id>").
 */
export interface MedalDefinitionDoc extends Timestamps {
  _id: Types.ObjectId;
  ownerId: Types.ObjectId;
  key: string;
  custom: boolean;
  name: string;
  description: string;
  targets: MedalTargets;
}

/**
 * How far one account is on one medal: a count (the tier follows from the medal's targets), or
 * just a tier picked without a count. Removed when it has neither.
 */
export interface MedalProgressDoc extends Timestamps {
  _id: Types.ObjectId;
  ownerId: Types.ObjectId;
  accountId: Types.ObjectId;
  medalKey: string;
  /** The count, or null when only a tier was picked. */
  progress: number | null;
  /** The tier picked without a count (null whenever there's a count). */
  tier?: MedalTier | null;
}

const userSchema = new Schema<UserDoc>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, default: null },
    image: { type: String, default: null },
    passwordHash: { type: String },
    emailVerifiedAt: { type: Date },
    sessionVersion: { type: Number },
    signInMethods: { type: [String], default: undefined },
    wishlistSeeded: { type: Boolean },
    signUpHoneypot: { type: Boolean },
    noteTagsSeeded: { type: Boolean },
    homeSettings: {
      type: new Schema(
        {
          hiddenSections: { type: [String], enum: HOME_SECTIONS, default: [] },
          hiddenTabs: { type: [String], enum: NOTE_TABS, default: [] },
          hiddenTagIds: { type: [ObjectId], default: [] },
        },
        { _id: false },
      ),
      default: undefined,
    },
    workingOnBoards: {
      type: [
        new Schema<WorkingOnBoardDoc>({
          name: { type: String, required: true },
          tagIds: { type: [ObjectId], default: [] },
          tabs: { type: [String], enum: NOTE_TABS, default: [] },
          accountIds: { type: [ObjectId], default: [] },
          highOnly: { type: Boolean, default: false },
        }),
      ],
      default: undefined,
    },
  },
  { timestamps: true },
);

const emailTokenSchema = new Schema<EmailTokenDoc>(
  {
    userId: { type: ObjectId, ref: "User", required: true },
    kind: { type: String, enum: EMAIL_TOKEN_KINDS, required: true },
    tokenHash: { type: String, required: true, unique: true },
    // MongoDB removes them once expired (the TTL monitor runs about once a minute).
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
  },
  { timestamps: true },
);

const signInFailureSchema = new Schema<SignInFailureDoc>({
  email: { type: String, required: true, unique: true },
  count: { type: Number, required: true, default: 0 },
  // The TTL monitor removes it about a minute after this; checkPassword also ignores it after.
  expiresAt: { type: Date, required: true, index: { expires: 0 } },
});

const rateLimitSchema = new Schema<RateLimitDoc>({
  key: { type: String, required: true, unique: true },
  count: { type: Number, required: true, default: 0 },
  // Removed by the TTL monitor about a minute after this; hitLimit also ignores it after.
  expiresAt: { type: Date, required: true, index: { expires: 0 } },
});

const goAccountSchema = new Schema<GoAccountDoc>(
  {
    ownerId: { type: ObjectId, ref: "User", required: true },
    name: { type: String, required: true, trim: true },
    team: { type: String, enum: TEAMS, required: true, default: "NONE" },
    level: { type: Number, required: true, default: 1 },
    friendCode: { type: String, default: "" },
    referralCode: { type: String, default: "" },
    raidPasses: { type: Number, required: true, default: 0 },
    remoteRaidPasses: { type: Number, required: true, default: 0 },
    maxParticles: { type: Number, required: true, default: 0 },
    coins: { type: Number, required: true, default: 0 },
    rareCandy: { type: Number, required: true, default: 0 },
    rareCandyXl: { type: Number, required: true, default: 0 },
    raidPassesUpdatedAt: { type: Date, default: null },
    remoteRaidPassesUpdatedAt: { type: Date, default: null },
    maxParticlesUpdatedAt: { type: Date, default: null },
    coinsUpdatedAt: { type: Date, default: null },
    medalsUpdatedAt: { type: Date, default: null },
    rareCandyUpdatedAt: { type: Date, default: null },
    rareCandyXlUpdatedAt: { type: Date, default: null },
    bulk: { type: Boolean, default: false },
    favorite: { type: Boolean, default: false },
    main: { type: Boolean, default: false },
    groupId: { type: ObjectId, ref: "AccountGroup", default: null, index: true },
    positions: {
      type: new Schema(
        Object.fromEntries(NOTE_TABS.map((t) => [t, { type: String, default: null }])),
        { _id: false },
      ),
      required: true,
      default: {},
    },
  },
  { timestamps: true },
);
goAccountSchema.index({ ownerId: 1 });
// At most one main account per owner.
goAccountSchema.index(
  { ownerId: 1, main: 1 },
  { unique: true, partialFilterExpression: { main: true } },
);

const noteSchema = new Schema<NoteDoc>(
  {
    ownerId: { type: ObjectId, ref: "User", required: true },
    accountId: { type: ObjectId, ref: "GoAccount", required: true, index: true },
    tab: { type: String, enum: NOTE_TABS, required: true },
    text: { type: String, required: true },
    priority: { type: String, enum: NOTE_PRIORITIES, required: true, default: "NORMAL" },
    tagIds: { type: [ObjectId], ref: "NoteTag", default: [] },
    dueAt: { type: Date, default: null },
    // Legacy: read once by the tag migration, never written.
    category: { type: String },
    done: { type: Boolean, required: true, default: false },
    ownedPokemonId: { type: String, default: null, index: true },
    subTab: { type: String, default: null },
    pin: {
      type: new Schema(
        { boardId: { type: ObjectId, required: true }, position: { type: String, required: true } },
        { _id: false },
      ),
      default: null,
    },
  },
  { timestamps: true },
);
noteSchema.index({ ownerId: 1, createdAt: -1 });

const noteTagSchema = new Schema<NoteTagDoc>(
  {
    ownerId: { type: ObjectId, ref: "User", required: true },
    name: { type: String, required: true, trim: true },
    nameKey: { type: String, required: true },
    color: { type: String, required: true },
  },
  { timestamps: true },
);
noteTagSchema.index({ ownerId: 1, nameKey: 1 }, { unique: true });

const pokemonCacheSchema = new Schema<PokemonCacheDoc>({
  _id: { type: String, required: true },
  fetchedAt: { type: Date, required: true },
  // Stored as plain data: a few thousand small objects, read and written whole.
  entries: { type: Schema.Types.Mixed, required: true },
  hash: { type: String, default: null },
  etag: { type: String, default: null },
});

const raidBossCacheSchema = new Schema<RaidBossCacheDoc>({
  _id: { type: String, required: true },
  fetchedAt: { type: Date, required: true },
  bosses: { type: Schema.Types.Mixed, required: true },
});

const raidedBossSchema = new Schema<RaidedBossDoc>(
  {
    ownerId: { type: ObjectId, ref: "User", required: true, index: true },
    accountId: { type: ObjectId, ref: "GoAccount", required: true },
    key: { type: String, required: true },
    name: { type: String, default: "" },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
raidedBossSchema.index({ accountId: 1, key: 1 }, { unique: true });

const luckyPairSchema = new Schema<LuckyPairDoc>(
  {
    ownerId: { type: ObjectId, ref: "User", required: true },
    accountIds: { type: [ObjectId], ref: "GoAccount", required: true },
    pairKey: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
// Not a unique index on accountIds: on an array that would make each account unique, allowing
// only one lucky friend per account.
luckyPairSchema.index({ ownerId: 1, pairKey: 1 }, { unique: true });
luckyPairSchema.index({ accountIds: 1 });

/** An owned Pokémon inside another document (see src/lib/owned-pokemon.ts). Reused by trackers. */
export const ownedPokemonSchema = new Schema<OwnedPokemon>(
  {
    pokemonId: { type: String, required: true },
    // A stable id for this particular kept Pokémon, set by the client, so notes can attach to
    // it. Null for ones kept before this existed.
    id: { type: String, default: null },
    ...Object.fromEntries(
      OWNED_POKEMON_FLAGS.map((f) => [f, { type: Boolean, required: true, default: false }]),
    ),
    // Details (src/lib/owned-pokemon.ts), null until entered. Older documents may lack them.
    level: { type: Number, default: null },
    cp: { type: Number, default: null },
    ivAttack: { type: Number, default: null },
    ivDefense: { type: Number, default: null },
    ivStamina: { type: Number, default: null },
    fastMove: { type: String, default: null },
    chargedMove: { type: String, default: null },
    chargedMove2: { type: String, default: null },
    locationCard: { type: String, default: null },
  },
  { _id: false },
);

const battlePartySchema = new Schema<BattlePartyDoc>(
  {
    ownerId: { type: ObjectId, ref: "User", required: true },
    accountId: { type: ObjectId, ref: "GoAccount", required: true },
    type: { type: String, enum: PARTY_TYPES, required: true },
    members: { type: [ownedPokemonSchema], default: [] },
    rating: { type: String, enum: [...BATTLE_RATINGS, null], default: null },
  },
  { timestamps: true },
);
battlePartySchema.index({ accountId: 1, type: 1 }, { unique: true });
battlePartySchema.index({ ownerId: 1 });

const tradeFodderSchema = new Schema<TradeFodderDoc>(
  {
    ownerId: { type: ObjectId, ref: "User", required: true },
    accountId: { type: ObjectId, ref: "GoAccount", required: true },
    pokemon: { type: ownedPokemonSchema, required: true },
    key: { type: String, required: true },
    quantity: { type: Number, required: true, default: 1 },
    note: { type: String, default: "" },
    bulk: { type: Boolean, default: false },
    position: { type: Number },
  },
  { timestamps: true },
);
tradeFodderSchema.index({ accountId: 1, key: 1 }, { unique: true });
tradeFodderSchema.index({ ownerId: 1, createdAt: 1 });

const gymSchema = new Schema<GymDoc>(
  {
    ownerId: { type: ObjectId, ref: "User", required: true },
    accountId: { type: ObjectId, ref: "GoAccount", required: true },
    latitude: { type: Number, required: true },
    longitude: { type: Number, required: true },
    key: { type: String, required: true },
    name: { type: String, default: "" },
    addedAt: { type: Date, required: true },
  },
  { timestamps: true },
);
gymSchema.index({ accountId: 1, key: 1 }, { unique: true });
gymSchema.index({ ownerId: 1, addedAt: 1 });

const wishlistColumnSchema = new Schema<WishlistColumnDoc>(
  {
    ownerId: { type: ObjectId, ref: "User", required: true },
    pokemon: { type: ownedPokemonSchema, required: true },
    key: { type: String, required: true },
    count: { type: Number, required: true, default: 1 },
    position: { type: String, required: true },
    tagIds: { type: [ObjectId], ref: "WishlistTag", default: [] },
    label: { type: String },
    note: { type: String },
  },
  { timestamps: true },
);
wishlistColumnSchema.index({ ownerId: 1, key: 1 }, { unique: true });

const wishlistTagSchema = new Schema<WishlistTagDoc>(
  {
    ownerId: { type: ObjectId, ref: "User", required: true },
    name: { type: String, required: true, trim: true },
    nameKey: { type: String, required: true },
    color: { type: String, required: true },
  },
  { timestamps: true },
);
wishlistTagSchema.index({ ownerId: 1, nameKey: 1 }, { unique: true });

const wishlistPageSchema = new Schema<WishlistPageDoc>(
  {
    ownerId: { type: ObjectId, ref: "User", required: true },
    name: { type: String, required: true, trim: true },
    nameKey: { type: String, required: true },
    filter: {
      type: [
        new Schema<WishlistFilterChipDoc>(
          {
            kind: { type: String, enum: WISHLIST_FILTER_KINDS, required: true },
            value: { type: String, required: true },
          },
          { _id: false },
        ),
      ],
      default: [],
    },
    order: { type: [ObjectId], ref: "WishlistColumn", default: [] },
  },
  { timestamps: true },
);
wishlistPageSchema.index({ ownerId: 1, nameKey: 1 }, { unique: true });

const wishlistMarkSchema = new Schema<WishlistMarkDoc>(
  {
    ownerId: { type: ObjectId, ref: "User", required: true },
    accountId: { type: ObjectId, ref: "GoAccount", required: true },
    columnId: { type: ObjectId, ref: "WishlistColumn", required: true, index: true },
    slots: { type: [{ type: String, enum: WISH_STATES }], default: [] },
  },
  { timestamps: true },
);
wishlistMarkSchema.index({ accountId: 1, columnId: 1 }, { unique: true });

const unownSchema = new Schema<UnownDoc>(
  {
    ownerId: { type: ObjectId, ref: "User", required: true },
    accountId: { type: ObjectId, ref: "GoAccount", required: true, unique: true },
    ...Object.fromEntries(UNOWN_VARIANTS.map((v) => [v, { type: [String], default: [] }])),
  },
  { timestamps: true },
);

const medalDefinitionSchema = new Schema<MedalDefinitionDoc>(
  {
    ownerId: { type: ObjectId, ref: "User", required: true },
    key: { type: String, required: true },
    custom: { type: Boolean, required: true, default: false },
    name: { type: String, default: "" },
    description: { type: String, default: "" },
    targets: { type: [Number], required: true },
  },
  { timestamps: true },
);
medalDefinitionSchema.index({ ownerId: 1, key: 1 }, { unique: true });

const medalProgressSchema = new Schema<MedalProgressDoc>(
  {
    ownerId: { type: ObjectId, ref: "User", required: true },
    accountId: { type: ObjectId, ref: "GoAccount", required: true },
    medalKey: { type: String, required: true },
    progress: { type: Number, default: null },
    tier: { type: String, enum: [...MEDAL_TIERS, null], default: null },
  },
  { timestamps: true },
);
medalProgressSchema.index({ accountId: 1, medalKey: 1 }, { unique: true });
medalProgressSchema.index({ ownerId: 1, medalKey: 1 });

const accountGroupSchema = new Schema<AccountGroupDoc>(
  {
    ownerId: { type: ObjectId, ref: "User", required: true },
    name: { type: String, required: true, trim: true },
    nameKey: { type: String, required: true },
    tags: { type: [String], required: true, default: [] },
    favorite: { type: Boolean, required: true, default: false },
    color: { type: String, enum: [...GROUP_COLORS, null], default: null },
  },
  { timestamps: true },
);
accountGroupSchema.index({ ownerId: 1, nameKey: 1 }, { unique: true });

function model<T>(name: string, schema: Schema<T>): Model<T> {
  // This file runs more than once in one server: Next.js dev reloads it, and the page code and the
  // API code each load their own copy. Replace an existing model rather than reuse it (a reused
  // model keeps its old schema). Overwrite instead of deleteModel(): deleteModel also drops the
  // model's collection from the connection, and a copy still held by other code then buffers
  // every query until it times out after a reconnect.
  return mongoose.model<T>(name, schema, undefined, { overwriteModels: true });
}

export const UserModel = model("User", userSchema);
export const EmailTokenModel = model("EmailToken", emailTokenSchema);
export const SignInFailureModel = model("SignInFailure", signInFailureSchema);
export const RateLimitModel = model("RateLimit", rateLimitSchema);
export const GoAccountModel = model("GoAccount", goAccountSchema);
export const AccountGroupModel = model("AccountGroup", accountGroupSchema);
export const NoteModel = model("Note", noteSchema);
export const NoteTagModel = model("NoteTag", noteTagSchema);
export const PokemonCacheModel = model("PokemonCache", pokemonCacheSchema);
export const RaidBossCacheModel = model("RaidBossCache", raidBossCacheSchema);
export const RaidedBossModel = model("RaidedBoss", raidedBossSchema);
export const LuckyPairModel = model("LuckyPair", luckyPairSchema);
export const BattlePartyModel = model("BattleParty", battlePartySchema);
export const TradeFodderModel = model("TradeFodder", tradeFodderSchema);
export const GymModel = model("Gym", gymSchema);
export const UnownModel = model("Unown", unownSchema);
export const WishlistColumnModel = model("WishlistColumn", wishlistColumnSchema);
export const WishlistMarkModel = model("WishlistMark", wishlistMarkSchema);
export const WishlistTagModel = model("WishlistTag", wishlistTagSchema);
export const WishlistPageModel = model("WishlistPage", wishlistPageSchema);
export const MedalDefinitionModel = model("MedalDefinition", medalDefinitionSchema);
export const MedalProgressModel = model("MedalProgress", medalProgressSchema);
