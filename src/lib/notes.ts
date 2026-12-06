// Notes: one per account and dashboard tab, shown on that tab, on Home and in the Accounts tab's feed. Each
// note can carry several of the owner's tags and a due date ("Finish by").

import { z } from "zod";
import { contrastRatio } from "./contrast";
import { cleanName } from "./names";

/** Which tab a note belongs to (in the order the tabs appear). */
export const NOTE_TABS = [
  "GENERAL",
  "LUCKY",
  "BATTLE",
  "TRADE",
  "WISHLIST",
  "UNOWN",
  "MEDALS",
  "GYMS",
] as const;
export type NoteTab = (typeof NOTE_TABS)[number];

export const NOTE_TAB_INFO: Record<NoteTab, { label: string; href: string }> = {
  GENERAL: { label: "Accounts", href: "/accounts" },
  LUCKY: { label: "Lucky Chart", href: "/lucky" },
  BATTLE: { label: "Battle Parties", href: "/battle" },
  TRADE: { label: "Outbox", href: "/outbox" },
  WISHLIST: { label: "Wishlist", href: "/wishlist" },
  UNOWN: { label: "Unown", href: "/unown" },
  MEDALS: { label: "Medals", href: "/medals" },
  GYMS: { label: "Gyms", href: "/gyms" },
};

export const NOTE_PRIORITIES = ["HIGH", "NORMAL"] as const;
export type NotePriority = (typeof NOTE_PRIORITIES)[number];

/**
 * The tags every owner starts with (added the first time their tags are loaded). They were once
 * fixed categories: `legacyKey` is the old category a note may still have stored, which becomes
 * this tag (see noteTagsOf in the schema).
 */
export const DEFAULT_NOTE_TAGS = [
  { legacyKey: "TRADE", name: "Trade", color: "#2563eb" },
  { legacyKey: "POWER_UP", name: "Power Up", color: "#f59e0b" },
  { legacyKey: "MEDAL", name: "Medal", color: "#d4af37" },
  { legacyKey: "TRADE_TO_MAIN", name: "Trade to Main", color: "#16a34a" },
  { legacyKey: "TRADE_TO_ALT", name: "Trade to Alt", color: "#0891b2" },
  { legacyKey: "SPECIAL_RESEARCH", name: "Special Research", color: "#7c3aed" },
  { legacyKey: "NEEDS_TM", name: "Needs TM", color: "#ea580c" },
  { legacyKey: "NEEDS_ELITE_TM", name: "Needs Elite TM", color: "#c026d3" },
  { legacyKey: "EVOLVE_COMMUNITY_DAY", name: "Evolve Community Day", color: "#be123c" },
  { legacyKey: "OTHER", name: "Other", color: "#6b7280" },
] as const;

/** The old blank category: notes with it get no tag. */
export const LEGACY_NO_CATEGORY = "NONE";

const LIGHT_TEXT = "#ffffff";
// Pure black, not the theme's near-black: with it, any background reaches 4.5:1 with one of the two.
const DARK_TEXT = "#000000";

/** The text color for a tag chip on `background`: white or black, whichever reads better. */
export function tagTextColor(background: string): string {
  return contrastRatio(background, LIGHT_TEXT) >= contrastRatio(background, DARK_TEXT)
    ? LIGHT_TEXT
    : DARK_TEXT;
}

export const NOTE_TAG_NAME_MAX = 30;
/** The most tags one owner can have. */
export const NOTE_TAG_LIMIT = 50;
/** A new tag's color until another is picked. */
export const DEFAULT_TAG_COLOR = "#3b82f6";

export const noteTagNameSchema = z
  .string()
  .overwrite(cleanName)
  .min(1, "Name the tag")
  .max(NOTE_TAG_NAME_MAX, `Use at most ${NOTE_TAG_NAME_MAX} characters`);

export const hexColorSchema = z
  .string()
  .trim()
  .regex(/^#[0-9a-f]{6}$/i, "Use a color like #3b82f6")
  .transform((c) => c.toLowerCase());

export const NOTE_MAX = 500;
/** The most notes one person can have, on all their accounts together (done ones included). */
export const NOTE_LIMIT = 5000;

export const noteTextSchema = z
  .string()
  .trim()
  .min(1, "Write something first")
  .max(NOTE_MAX, `Use at most ${NOTE_MAX.toLocaleString("en")} characters`);

/** A due date as sent by the browser (an ISO time), within a sensible range. */
export const dueAtSchema = z.iso
  .datetime({ offset: true, error: "Pick a date and an hour" })
  .transform((s) => new Date(s))
  .refine(
    (d) => d.getUTCFullYear() >= 2000 && d.getUTCFullYear() <= 2100,
    "Pick a date between 2000 and 2100",
  );

/** A due date being picked: a local date ("2026-08-08") and hour (0–23). */
export type DueParts = { date: string; hour: number };

/** The ISO time for a local date and hour. */
export function dueFromParts({ date, hour }: DueParts): string {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  return new Date(y, m - 1, d, hour).toISOString();
}

/** A due date's local date and hour (for editing it). */
export function dueParts(value: string | Date): DueParts {
  const d = new Date(value);
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    hour: d.getHours(),
  };
}

type SortableNote = {
  priority: NotePriority;
  done: boolean;
  createdAt: string | Date;
  dueAt?: string | Date | null;
};

const time = (value: string | Date) => new Date(value).getTime();

/**
 * Open notes before done ones, then High before Normal, then notes with a due date (soonest first)
 * before those without, then newest first.
 */
export function compareNotes(a: SortableNote, b: SortableNote): number {
  if (a.done !== b.done) return a.done ? 1 : -1;
  if (a.priority !== b.priority) return a.priority === "HIGH" ? -1 : 1;
  if (!!a.dueAt !== !!b.dueAt) return a.dueAt ? -1 : 1;
  if (a.dueAt && b.dueAt && time(a.dueAt) !== time(b.dueAt)) return time(a.dueAt) - time(b.dueAt);
  return time(b.createdAt) - time(a.createdAt);
}
