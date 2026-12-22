import { z } from "zod";
import { accountPatchSchema } from "./accounts";
import { BATTLE_RATINGS, PARTY_MAX, PARTY_TYPES } from "./battle";
import { newGroupSchema } from "./groups";
import { gymInputSchema, GYMS_MAX } from "./gyms";
import { customMedalSchema, MEDAL_TIERS, progressSchema, targetsSchema } from "./medals";
import {
  dueAtSchema,
  hexColorSchema,
  NOTE_PRIORITIES,
  NOTE_TABS,
  noteTagNameSchema,
  noteTextSchema,
} from "./notes";
import { ownedPokemonSchema } from "./owned-pokemon";
import { bossKeySchema, RAIDED_LIMIT } from "./raids";
import { quantitySchema, tradeNoteSchema } from "./trade";
import { unownLetterSchema, UNOWN_VARIANTS } from "./unown";
import {
  columnCountSchema,
  COLUMN_COUNT_MAX,
  columnLabelSchema,
  columnNoteSchema,
  WISH_STATES,
  WISHLIST_TAG_LIMIT,
} from "./wishlist";
import { boardNameSchema, WORKING_ON_BOARD_LIMIT } from "./working-on";

// The account export file (General → Export Accounts) and what Import Accounts accepts. One JSON
// object: the owner-level things the accounts refer to (groups, note tags, Wishlist columns, medal
// definitions, Currently Working On boards), and each account with everything tracked for it.
// Accounts and their friends are matched by name, groups, tags and boards by name, Wishlist columns
// by Pokémon-with-tags, medals by key (own medals by name), so a file can go into any login.

export const EXPORT_FORMAT = "celadon-accounts";
export const EXPORT_VERSION = 1;
/** The most accounts one file may hold. */
export const IMPORT_ACCOUNTS_MAX = 1000;
/** The largest file Import Accounts reads. */
export const IMPORT_BYTES_MAX = 10 * 1024 * 1024;

const isoDate = z.iso
  .datetime({ offset: true, error: "Use an ISO date and time" })
  .transform((s) => new Date(s));

const listOf = <T extends z.ZodType>(item: T, max: number, what: string) =>
  z
    .array(item)
    .max(max, `At most ${max.toLocaleString("en")} ${what}`)
    .default([]);

const noteSchema = z.object({
  tab: z.enum(NOTE_TABS),
  text: noteTextSchema,
  priority: z.enum(NOTE_PRIORITIES).default("NORMAL"),
  tags: listOf(noteTagNameSchema, 50, "tags"),
  dueAt: dueAtSchema.nullable().default(null),
  done: z.boolean().default(false),
  /** The kept Pokémon (in a battle party) it's about, by that Pokémon's id in this file. */
  ownedPokemonId: z.string().max(100).nullable().default(null),
  /** The part of its tab it's on (a party type, BULK), or null. Missing in older files. */
  subTab: z.string().max(30).nullable().default(null),
  /**
   * Where it's pinned on Currently Working On: the board's index in the file's
   * `workingOnBoards`, and its place among the notes pinned there. Missing in older files.
   */
  pin: z
    .object({ board: z.number().int().min(0), order: z.number().int().min(0) })
    .nullable()
    .default(null),
  createdAt: isoDate.nullable().default(null),
});

const accountSchema = accountPatchSchema.required({ name: true }).extend({
  main: z.boolean().default(false),
  group: newGroupSchema.shape.name.nullable().default(null),
  raidPassesUpdatedAt: isoDate.nullable().default(null),
  remoteRaidPassesUpdatedAt: isoDate.nullable().default(null),
  maxParticlesUpdatedAt: isoDate.nullable().default(null),
  coinsUpdatedAt: isoDate.nullable().default(null),
  medalsUpdatedAt: isoDate.nullable().default(null),
  rareCandyUpdatedAt: isoDate.nullable().default(null),
  rareCandyXlUpdatedAt: isoDate.nullable().default(null),
  notes: listOf(noteSchema, 2000, "notes"),
  battleParties: listOf(
    z.object({
      type: z.enum(PARTY_TYPES),
      members: z.array(ownedPokemonSchema).max(PARTY_MAX).default([]),
      rating: z.enum(BATTLE_RATINGS).nullable().default(null),
    }),
    PARTY_TYPES.length,
    "battle parties",
  ),
  outbox: listOf(
    z.object({
      pokemon: ownedPokemonSchema,
      quantity: quantitySchema.default(1),
      note: tradeNoteSchema.default(""),
      bulk: z.boolean().default(false),
    }),
    5000,
    "Outbox entries",
  ),
  gyms: listOf(gymInputSchema, GYMS_MAX, "gyms"),
  /** Letters per kind (normal, shiny, lucky, xxl, xxs). */
  unown: z
    .partialRecord(z.enum(UNOWN_VARIANTS), z.array(unownLetterSchema).max(28))
    .nullable()
    .default(null),
  medals: listOf(
    z.object({
      key: z.string().min(1).max(100),
      progress: progressSchema.nullable().default(null),
      tier: z.enum(MEDAL_TIERS).nullable().default(null),
      updatedAt: isoDate.nullable().default(null),
    }),
    500,
    "medals",
  ),
  /** Boxes per Wishlist column, by the column's index in the file's `wishlistColumns`. */
  wishlist: listOf(
    z.object({
      column: z.number().int().min(0),
      slots: z.array(z.enum(WISH_STATES)).max(COLUMN_COUNT_MAX),
    }),
    100,
    "Wishlist marks",
  ),
  /** Raid bosses it has beaten (Rising Star Tracker). Missing in older files. */
  raidedBosses: listOf(
    z.object({ key: bossKeySchema, name: z.string().max(100).default("") }),
    RAIDED_LIMIT,
    "raid bosses",
  ),
  /** Names of this account's lucky friends. */
  luckyFriends: listOf(accountPatchSchema.shape.name.unwrap(), IMPORT_ACCOUNTS_MAX, "friends"),
});

export const accountExportSchema = z.object({
  format: z.literal(EXPORT_FORMAT, { error: "This isn't a Celadon account export" }),
  version: z.literal(EXPORT_VERSION, {
    error: `Celadon can't read this export's version (it reads version ${EXPORT_VERSION})`,
  }),
  exportedAt: isoDate.nullable().default(null),
  groups: listOf(newGroupSchema, 1000, "groups"),
  noteTags: listOf(z.object({ name: noteTagNameSchema, color: hexColorSchema }), 200, "tags"),
  wishlistColumns: listOf(
    z.object({
      pokemon: ownedPokemonSchema,
      count: columnCountSchema,
      label: columnLabelSchema.default(""),
      note: columnNoteSchema.default(""),
      /** Its column tags, by name (see `wishlistTags`). */
      tags: listOf(noteTagNameSchema, WISHLIST_TAG_LIMIT, "column tags"),
    }),
    100,
    "Wishlist columns",
  ),
  wishlistTags: listOf(
    z.object({ name: noteTagNameSchema, color: hexColorSchema }),
    200,
    "column tags",
  ),
  /** Changed targets for built-in medals (`custom` false) and the owner's own medals. */
  medalDefinitions: listOf(
    z
      .object({
        key: z.string().min(1).max(100),
        custom: z.boolean(),
        name: customMedalSchema.shape.name.or(z.literal("")).default(""),
        description: customMedalSchema.shape.description.default(""),
        targets: targetsSchema,
      })
      .refine((d) => !d.custom || d.name !== "", {
        message: "A medal of your own needs a name",
        path: ["name"],
      }),
    300,
    "medal definitions",
  ),
  /** Currently Working On's boards, in order, with their filters (tags and accounts by name). */
  workingOnBoards: listOf(
    z.object({
      name: boardNameSchema,
      tags: listOf(noteTagNameSchema, 50, "tags"),
      tabs: listOf(z.enum(NOTE_TABS), NOTE_TABS.length, "tabs"),
      accounts: listOf(accountPatchSchema.shape.name.unwrap(), 500, "accounts"),
      highOnly: z.boolean().default(false),
    }),
    WORKING_ON_BOARD_LIMIT,
    "boards",
  ),
  accounts: z
    .array(accountSchema)
    .max(IMPORT_ACCOUNTS_MAX, `At most ${IMPORT_ACCOUNTS_MAX.toLocaleString("en")} accounts`),
});

/** A file after checking (dates as Dates, defaults filled in). */
export type AccountExport = z.infer<typeof accountExportSchema>;
export type ExportedAccount = AccountExport["accounts"][number];
/** A file as written (dates as ISO strings). */
export type AccountExportFile = z.input<typeof accountExportSchema>;

/**
 * Where a problem is, for people: "Account 3 (Ash), notes 2, text" rather than a raw path.
 */
function placeOf(path: readonly PropertyKey[], data: unknown): string {
  const parts: string[] = [];
  for (const [i, key] of path.entries()) {
    if (typeof key === "number") {
      const previous = parts.pop() ?? "";
      if (i === 1 && path[0] === "accounts") {
        const name = (data as { accounts?: { name?: unknown }[] })?.accounts?.[key]?.name;
        parts.push(`Account ${key + 1}${typeof name === "string" && name ? ` (${name})` : ""}`);
      } else parts.push(`${previous} ${key + 1}`.trim());
    } else parts.push(String(key));
  }
  return parts.join(", ");
}

/**
 * Checks an export file's text. Returns the file, or the problems (the first few) to show.
 */
export function readAccountExport(
  text: string,
): { ok: true; file: AccountExport } | { ok: false; problems: string[] } {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, problems: ["This file isn't valid JSON"] };
  }
  if (
    !data ||
    typeof data !== "object" ||
    (data as { format?: unknown }).format !== EXPORT_FORMAT
  ) {
    return { ok: false, problems: ["This isn't a Celadon account export"] };
  }
  const result = accountExportSchema.safeParse(data);
  if (result.success) return { ok: true, file: result.data };
  const problems = result.error.issues.slice(0, 5).map((issue) =>
    // The format and version messages say it all.
    issue.path.length && !["format", "version"].includes(String(issue.path[0]))
      ? `${placeOf(issue.path, data)}: ${issue.message}`
      : issue.message,
  );
  if (result.error.issues.length > 5) {
    problems.push(`…and ${result.error.issues.length - 5} more problems`);
  }
  return { ok: false, problems };
}

/**
 * The export's file name: "<name>_account_data_<YYYY-MM-DD>.json", from the person's display
 * name (or their email before the @), with anything a file name can't hold made "_".
 */
export function exportFileName(name: string | null | undefined, email: string, date: Date) {
  const who =
    (name?.trim() || email.split("@")[0] || "celadon")
      .replace(/[^\p{L}\p{N}._-]+/gu, "_")
      .replace(/^[._]+|_+$/g, "") || "celadon";
  const pad = (n: number) => String(n).padStart(2, "0");
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return `${who}_account_data_${day}.json`;
}
