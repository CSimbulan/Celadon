// Pokémon as Celadon uses them: one entry per species or form, with a display name, types and
// flags, built from pokemon-go-api's game data (see src/server/pokemon/). Shared by client and
// server: the names, search and sort are plain functions.

import type { PokemonType } from "./pokemon-types";

export type PokemonClass = "LEGENDARY" | "MYTHIC" | "ULTRA_BEAST";

export type PokemonEntry = {
  /** Stable id: the form name ("RATTATA_ALOLA") or, for the base form, the species ("RATTATA"). */
  id: string;
  dex: number;
  /** The species ("RATTATA"). */
  species: string;
  /** "Rattata" */
  name: string;
  /** "Alola", "Fall 2019", "A" (Unown); null for the base form. */
  form: string | null;
  types: PokemonType[];
  pokemonClass: PokemonClass | null;
  costume: boolean;
  /** Icon file names from the game data, e.g. "pm19.fALOLA.icon.png" (no URL yet). */
  icon: string | null;
  shinyIcon: string | null;
  /** Base attack, defense and stamina (HP), for working out CP; null if the data has none. */
  stats: PokemonStats | null;
  /** Move ids it can know ("FIRE_SPIN_FAST"), elite ones included. */
  fastMoves: string[];
  chargedMoves: string[];
  /** Moves from the lists above that need an Elite TM or come with shadow / purified forms. */
  eliteMoves: string[];
};

export type PokemonStats = { attack: number; defense: number; stamina: number };

/** Species whose name isn't just its id in title case. */
const SPECIAL_NAMES: Record<string, string> = {
  NIDORAN_FEMALE: "Nidoran♀",
  NIDORAN_MALE: "Nidoran♂",
  FARFETCHD: "Farfetch’d",
  SIRFETCHD: "Sirfetch’d",
  MR_MIME: "Mr. Mime",
  MR_RIME: "Mr. Rime",
  MIME_JR: "Mime Jr.",
  HO_OH: "Ho-Oh",
  PORYGON_Z: "Porygon-Z",
  JANGMO_O: "Jangmo-o",
  HAKAMO_O: "Hakamo-o",
  KOMMO_O: "Kommo-o",
  TYPE_NULL: "Type: Null",
  FLABEBE: "Flabébé",
  WO_CHIEN: "Wo-Chien",
  CHIEN_PAO: "Chien-Pao",
  TING_LU: "Ting-Lu",
  CHI_YU: "Chi-Yu",
};

const titleCase = (id: string) =>
  id
    .toLowerCase()
    .split("_")
    .filter(Boolean)
    .map((w) => w[0]!.toUpperCase() + w.slice(1))
    .join(" ");

/** "MR_MIME" → "Mr. Mime", "TAPU_KOKO" → "Tapu Koko". */
export const speciesName = (species: string) => SPECIAL_NAMES[species] ?? titleCase(species);

const UNOWN_SYMBOLS: Record<string, string> = { EXCLAMATION_POINT: "!", QUESTION_MARK: "?" };

/**
 * A form's label without the species: "RATTATA_ALOLA" → "Alola", "PIKACHU_FALL_2019" →
 * "Fall 2019", "UNOWN_QUESTION_MARK" → "?". Null for the plain form ("_NORMAL" or none).
 */
export function formLabel(species: string, form: string | null | undefined): string | null {
  if (!form) return null;
  const rest = form.startsWith(`${species}_`) ? form.slice(species.length + 1) : form;
  if (!rest || rest === "NORMAL") return null;
  if (species === "UNOWN") return UNOWN_SYMBOLS[rest] ?? rest;
  return titleCase(rest);
}

/** "Rattata (Alola)", or just "Rattata". */
export const displayName = (p: Pick<PokemonEntry, "name" | "form">) =>
  p.form ? `${p.name} (${p.form})` : p.name;

/** Lowercase without accents or punctuation, for matching ("Flabébé" ~ "flabebe"). */
const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9♀♂]+/g, " ")
    .trim();

/**
 * Entries matching `query` (name, form or dex number) and `type`, best first: exact name, then
 * names starting with it, then names containing it; base forms before other forms, then by dex,
 * then in the game data's own order (Unown A to Z, then ! and ?).
 */
export function searchPokemon(
  entries: readonly PokemonEntry[],
  query: string,
  { type, limit = 20 }: { type?: PokemonType | null; limit?: number } = {},
): PokemonEntry[] {
  const q = fold(query);
  const dex = /^#?\d+$/.test(query.trim()) ? Number(query.trim().replace("#", "")) : null;
  const scored: { entry: PokemonEntry; score: number }[] = [];
  for (const entry of entries) {
    if (type && !entry.types.includes(type)) continue;
    const name = fold(entry.name);
    const full = fold(displayName(entry));
    let score: number;
    if (dex !== null) score = entry.dex === dex ? 0 : -1;
    else if (!q) score = 3;
    else if (name === q || full === q) score = 0;
    else if (name.startsWith(q)) score = 1;
    else if (full.includes(q)) score = 2;
    else score = -1;
    if (score >= 0) scored.push({ entry, score });
  }
  scored.sort(
    (a, b) =>
      a.score - b.score ||
      Number(!!a.entry.form) - Number(!!b.entry.form) ||
      a.entry.dex - b.entry.dex,
  );
  return scored.slice(0, limit).map((s) => s.entry);
}

/** "FIRE_SPIN_FAST" → "Fire Spin", "WEATHER_BALL_FIRE" → "Weather Ball Fire". */
export const moveName = (id: string) => titleCase(id.replace(/_FAST$/, ""));
