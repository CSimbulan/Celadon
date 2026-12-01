// Unown: which of the 28 letters each account has, kept separately for five kinds (normal, shiny,
// lucky, XXL, XXS). The letters use their own order, A–Z then ! and ? (the game data puts ! after E).

import { z } from "zod";

export const UNOWN_LETTERS = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ", "!", "?"] as const;
export type UnownLetter = (typeof UNOWN_LETTERS)[number];

export const UNOWN_VARIANTS = ["normal", "shiny", "lucky", "xxl", "xxs"] as const;
export type UnownVariant = (typeof UNOWN_VARIANTS)[number];

export const VARIANT_LABELS: Record<UnownVariant, string> = {
  normal: "Normal",
  shiny: "Shiny",
  lucky: "Lucky",
  xxl: "XXL",
  xxs: "XXS",
};

/** What the page shows: one kind, or "any" (a letter counts if the account has any kind). */
export type UnownView = "any" | UnownVariant;

export type UnownMarks = Record<UnownVariant, readonly string[]>;

export const unownLetterSchema = z.enum(UNOWN_LETTERS, { error: "Not an Unown letter" });

/** Letters in their own order, without repeats or anything that isn't a letter. */
export const sortLetters = (letters: Iterable<string>): UnownLetter[] => {
  const set = new Set(letters);
  return UNOWN_LETTERS.filter((l) => set.has(l));
};

/** Whether `marks` has `letter` in `view`. */
export const hasLetter = (marks: UnownMarks, view: UnownView, letter: string) =>
  view === "any"
    ? UNOWN_VARIANTS.some((v) => marks[v].includes(letter))
    : marks[view].includes(letter);

/** How many of the 28 letters are missing in `view`. */
export const missingCount = (marks: UnownMarks, view: UnownView) =>
  UNOWN_LETTERS.filter((l) => !hasLetter(marks, view, l)).length;
