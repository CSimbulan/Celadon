// Pokémon GO account fields: limits, formatting and validation shared by the browser (cell
// editing, the Add Account dialog) and the server (GraphQL resolvers check again).

import { z } from "zod";
import { TEAMS } from "./teams";

export const LEVEL = { min: 1, max: 80 } as const;
/** Generous caps that only stop typos (a few thousand raid passes is already a lot). */
export const COUNT_MAX = 99_999;
export const NAME_MAX = 40;
export const REFERRAL_MAX = 20;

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
    .trim()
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
} as const;

/** The first problem with a value for one field, or null if it's fine. */
export function fieldError<K extends keyof AccountPatch>(key: K, value: unknown): string | null {
  const result = accountPatchSchema.shape[key].safeParse(value);
  return result.success ? null : (result.error.issues[0]?.message ?? "Invalid value");
}
