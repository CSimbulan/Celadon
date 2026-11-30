// Notes: one per account and dashboard tab, shown on that tab and in the General tab's feed.

import { z } from "zod";

/** Which tab a note belongs to (in the order the tabs appear). */
export const NOTE_TABS = ["GENERAL", "LUCKY", "BATTLE", "TRADE", "UNOWN", "MEDALS"] as const;
export type NoteTab = (typeof NOTE_TABS)[number];

export const NOTE_TAB_INFO: Record<NoteTab, { label: string; href: string }> = {
  GENERAL: { label: "General", href: "/accounts" },
  LUCKY: { label: "Lucky Chart", href: "/lucky" },
  BATTLE: { label: "Battle Parties", href: "/battle" },
  TRADE: { label: "Trade Fodder", href: "/trade" },
  UNOWN: { label: "Unown", href: "/unown" },
  MEDALS: { label: "Medals", href: "/medals" },
};

export const NOTE_PRIORITIES = ["HIGH", "NORMAL"] as const;
export type NotePriority = (typeof NOTE_PRIORITIES)[number];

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
