// Pokémon GO account fields: limits, formatting and validation shared by the browser (cell
// editing, the Add Account dialog) and the server (GraphQL resolvers check again).

import { z } from "zod";
import { cleanName, nameKey } from "./names";
import { TEAMS } from "./teams";

export const LEVEL = { min: 1, max: 80 } as const;
/** Generous caps that only stop typos (a few thousand raid passes is already a lot). */
export const COUNT_MAX = 99_999;
/** Pokémon GO trainer names are at most 15 characters. */
export const NAME_MAX = 15;
export const REFERRAL_MAX = 20;
/** The most accounts one person can have (bulk ones included): stops one sign-up filling the database. */
export const ACCOUNT_LIMIT = 1000;

/** "1234 5678 9012" or "123456789012" → "123456789012"; spaces and dashes are ignored. */
export const normalizeFriendCode = (value: string) => value.replace(/[\s-]/g, "");

/** "123456789012" → "1234 5678 9012", as Pokémon GO shows it. Other values are left alone. */
export function formatFriendCode(code: string): string {
  return /^\d{12}$/.test(code) ? code.replace(/(\d{4})(?=\d)/g, "$1 ") : code;
}

const count = (label: string) =>
  z
    .number({ error: `${label} must be a number` })
    .int(`${label} must be a whole number`)
    .min(0, `${label} can't be negative`)
    .max(COUNT_MAX, `${label} can be at most ${COUNT_MAX.toLocaleString("en")}`);

/** Every editable account field, each optional (one cell at a time, or the whole dialog). */
export const accountPatchSchema = z.object({
  name: z
    .string()
    .overwrite(cleanName)
    .min(1, "Enter a name")
    .max(NAME_MAX, `Use at most ${NAME_MAX} characters`)
    .optional(),
  team: z.enum(TEAMS).optional(),
  level: z
    .number({ error: "Level must be a number" })
    .int("Level must be a whole number")
    .min(LEVEL.min, `Level must be ${LEVEL.min} to ${LEVEL.max}`)
    .max(LEVEL.max, `Level must be ${LEVEL.min} to ${LEVEL.max}`)
    .optional(),
  friendCode: z
    .string()
    .transform(normalizeFriendCode)
    .refine((v) => v === "" || /^\d{12}$/.test(v), "A friend code is 12 digits")
    .optional(),
  referralCode: z
    .string()
    .trim()
    .transform((v) => v.toUpperCase())
    .refine((v) => /^[A-Z0-9]*$/.test(v), "A referral code is letters and numbers")
    .refine((v) => v.length <= REFERRAL_MAX, `Use at most ${REFERRAL_MAX} characters`)
    .optional(),
  raidPasses: count("Raid passes").optional(),
  remoteRaidPasses: count("Remote raid passes").optional(),
  maxParticles: count("Max Particles").optional(),
  coins: count("Coins").optional(),
  rareCandy: count("Rare Candy").optional(),
  rareCandyXl: count("Rare Candy XL").optional(),
  bulk: z.boolean().optional(),
  favorite: z.boolean().optional(),
});

export type AccountPatch = z.infer<typeof accountPatchSchema>;

/** A new account needs a name; everything else starts at its default. */
export const newAccountSchema = accountPatchSchema.extend({
  name: accountPatchSchema.shape.name.unwrap(),
});

export const ACCOUNT_DEFAULTS = {
  team: "NONE",
  level: 1,
  friendCode: "",
  referralCode: "",
  raidPasses: 0,
  remoteRaidPasses: 0,
  maxParticles: 0,
  coins: 0,
  rareCandy: 0,
  rareCandyXl: 0,
  bulk: false,
  favorite: false,
} as const;

/** The counts that remember when they last changed (shown when hovering their General cell). */
export const TRACKED_COUNTS = [
  "raidPasses",
  "remoteRaidPasses",
  "maxParticles",
  "coins",
  "rareCandy",
  "rareCandyXl",
] as const;
export type TrackedCount = (typeof TRACKED_COUNTS)[number];
export type UpdatedAtKey = `${TrackedCount}UpdatedAt`;

/** "coins" → "coinsUpdatedAt": the field holding when that count last changed. */
export const updatedAtKey = <K extends TrackedCount>(key: K) => `${key}UpdatedAt` as const;

/** The first problem with a value for one field, or null if it's fine. */
export function fieldError<K extends keyof AccountPatch>(key: K, value: unknown): string | null {
  const result = accountPatchSchema.shape[key].safeParse(value);
  return result.success ? null : (result.error.issues[0]?.message ?? "Invalid value");
}

/** At most this many accounts from one Create Bulk Accounts. */
export const BULK_MAX = 500;
export const BULK_DIGITS = { min: 1, max: 6 } as const;

/**
 * Create Bulk Accounts: a name prefix and the last number, each number padded to `digits`.
 * "aaa", last 50, 4 digits, starting at 0 → aaa0000 … aaa0050.
 */
export const bulkAccountsSchema = z
  .object({
    prefix: z.string().trim().min(1, "Enter a name prefix"),
    last: z
      .number({ error: "The last number must be a number" })
      .int("The last number must be a whole number")
      .min(0, "The last number can't be negative"),
    digits: z
      .number({ error: "Digits must be a number" })
      .int("Digits must be a whole number")
      .min(BULK_DIGITS.min, `Digits must be ${BULK_DIGITS.min} to ${BULK_DIGITS.max}`)
      .max(BULK_DIGITS.max, `Digits must be ${BULK_DIGITS.min} to ${BULK_DIGITS.max}`),
    startAt: z.union([z.literal(0), z.literal(1)]),
  })
  .superRefine((v, ctx) => {
    if (v.prefix.length + v.digits > NAME_MAX) {
      ctx.addIssue({
        code: "custom",
        path: ["prefix"],
        message: `With ${v.digits} digits the prefix can be at most ${NAME_MAX - v.digits} characters`,
      });
    }
    if (v.last < v.startAt) {
      ctx.addIssue({
        code: "custom",
        path: ["last"],
        message: `The last number must be at least ${v.startAt}`,
      });
    } else if (v.last - v.startAt + 1 > BULK_MAX) {
      ctx.addIssue({
        code: "custom",
        path: ["last"],
        message: `Create at most ${BULK_MAX} accounts at once`,
      });
    }
    const needed = String(v.last).length;
    if (Number.isInteger(v.last) && v.last >= 0 && needed > v.digits) {
      ctx.addIssue({
        code: "custom",
        path: ["digits"],
        message: `${v.last} needs at least ${needed} digits`,
      });
    }
  });

export type BulkAccounts = z.infer<typeof bulkAccountsSchema>;

/** The names Create Bulk Accounts makes, in order (input already checked by `bulkAccountsSchema`). */
export function bulkNames({ prefix, last, digits, startAt }: BulkAccounts): string[] {
  const names: string[] = [];
  for (let n = startAt; n <= last; n++)
    names.push(cleanName(prefix) + String(n).padStart(digits, "0"));
  return names;
}

/**
 * Account names compared the way Import and Create Bulk Accounts skip ones you have, and no two
 * accounts may share: ignoring case and extra spaces.
 */
export const accountNameKey = nameKey;
