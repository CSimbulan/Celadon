// Notes: one per account and dashboard tab, shown on that tab and in the General tab's feed.

import { z } from "zod";
import { contrastRatio } from "./contrast";

/** Which tab a note belongs to (in the order the tabs appear). */
export const NOTE_TABS = [
  "GENERAL",
  "LUCKY",
  "BATTLE",
  "TRADE",
  "WISHLIST",
  "UNOWN",
  "MEDALS",
] as const;
export type NoteTab = (typeof NOTE_TABS)[number];

export const NOTE_TAB_INFO: Record<NoteTab, { label: string; href: string }> = {
  GENERAL: { label: "General", href: "/accounts" },
  LUCKY: { label: "Lucky Chart", href: "/lucky" },
  BATTLE: { label: "Battle Parties", href: "/battle" },
  TRADE: { label: "Outbox", href: "/outbox" },
  WISHLIST: { label: "Wishlist", href: "/wishlist" },
  UNOWN: { label: "Unown", href: "/unown" },
  MEDALS: { label: "Medals", href: "/medals" },
};

export const NOTE_PRIORITIES = ["HIGH", "NORMAL"] as const;
export type NotePriority = (typeof NOTE_PRIORITIES)[number];

/**
 * What kind of action a note is about, so the dashboard can group notes by category. NONE (blank,
 * white) is the default for new notes.
 */
export const NOTE_CATEGORIES = [
  "NONE",
  "TRADE",
  "POWER_UP",
  "MEDAL",
  "TRADE_TO_MAIN",
  "TRADE_TO_ALT",
  "SPECIAL_RESEARCH",
  "NEEDS_TM",
  "NEEDS_ELITE_TM",
  "EVOLVE_COMMUNITY_DAY",
  "OTHER",
] as const;
export type NoteCategory = (typeof NOTE_CATEGORIES)[number];

export const DEFAULT_NOTE_CATEGORY: NoteCategory = "NONE";

const CATEGORY_LABELS: Record<NoteCategory, string> = {
  NONE: "",
  TRADE: "Trade",
  POWER_UP: "Power Up",
  MEDAL: "Medal",
  TRADE_TO_MAIN: "Trade to Main",
  TRADE_TO_ALT: "Trade to Alt",
  SPECIAL_RESEARCH: "Special Research",
  NEEDS_TM: "Needs TM",
  NEEDS_ELITE_TM: "Needs Elite TM",
  EVOLVE_COMMUNITY_DAY: "Evolve Community Day",
  OTHER: "Other",
};

const CATEGORY_COLORS: Record<NoteCategory, string> = {
  NONE: "#ffffff",
  TRADE: "#2563eb",
  POWER_UP: "#f59e0b",
  MEDAL: "#d4af37",
  TRADE_TO_MAIN: "#16a34a",
  TRADE_TO_ALT: "#0891b2",
  SPECIAL_RESEARCH: "#7c3aed",
  NEEDS_TM: "#ea580c",
  NEEDS_ELITE_TM: "#c026d3",
  EVOLVE_COMMUNITY_DAY: "#be123c",
  OTHER: "#6b7280",
};

const LIGHT_TEXT = "#ffffff";
const DARK_TEXT = "#111827";

/** Each chip's background, with whichever of white or near-black reads better on it (both
 * tested to keep 4.5:1). */
export const NOTE_CATEGORY_INFO: Record<
  NoteCategory,
  { label: string; background: string; text: string }
> = Object.fromEntries(
  NOTE_CATEGORIES.map((category) => {
    const background = CATEGORY_COLORS[category];
    const text =
      contrastRatio(background, LIGHT_TEXT) >= contrastRatio(background, DARK_TEXT)
        ? LIGHT_TEXT
        : DARK_TEXT;
    return [category, { label: CATEGORY_LABELS[category], background, text }];
  }),
) as Record<NoteCategory, { label: string; background: string; text: string }>;

export const NOTE_MAX = 2000;

export const noteTextSchema = z
  .string()
  .trim()
  .min(1, "Write something first")
  .max(NOTE_MAX, `Use at most ${NOTE_MAX.toLocaleString("en")} characters`);

type SortableNote = { priority: NotePriority; done: boolean; createdAt: string | Date };

/** Open notes before done ones, then High before Normal, then newest first. */
export function compareNotes(a: SortableNote, b: SortableNote): number {
  if (a.done !== b.done) return a.done ? 1 : -1;
  if (a.priority !== b.priority) return a.priority === "HIGH" ? -1 : 1;
  return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
}
