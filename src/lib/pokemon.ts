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
  /**
   * A plain entry for a species the game only has in its forms (Vivillon, Unown, Giratina): its
   * game data lists no "_NORMAL" form. Left out of search; saved ones still show.
   */
  formOnly?: boolean;
  /**
   * A form players never see by that name (Raikou's "S"). Left out of search; saved ones still
   * show.
   */
  unlisted?: boolean;
  /**
   * Icon file names, e.g. "pm19.fALOLA.icon.png" (no URL yet): the game data's own, or once the
   * server has checked them against the uploaded pictures (src/server/pokemon/pictures.ts), the
   * nearest uploaded one, or null when there's none.
   */
  icon: string | null;
  shinyIcon: string | null;
  /** Uploaded pictures for a Mega (or Primal), Gigantamax or female one, when there are any. */
  megaIcon?: string | null;
  megaShinyIcon?: string | null;
  gigantamaxIcon?: string | null;
  gigantamaxShinyIcon?: string | null;
  femaleIcon?: string | null;
  femaleShinyIcon?: string | null;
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
  if (FORM_LABELS[form] !== undefined) return FORM_LABELS[form];
  const rest = form.startsWith(`${species}_`) ? form.slice(species.length + 1) : form;
  if (!rest || rest === "NORMAL") return null;
  if (species === "UNOWN") return UNOWN_SYMBOLS[rest] ?? rest;
  if (REST_LABELS[rest] !== undefined) return REST_LABELS[rest];
  // Spinda's 20 spot patterns are numbered 00 to 19 in the game data.
  if (species === "SPINDA" && /^\d+$/.test(rest)) return `Pattern ${Number(rest) + 1}`;
  return titleCase(
    rest
      .split("_")
      .map((word) => EVENT_WORDS[word] ?? word.replace(/^0+(?=\d)/, ""))
      .join("_"),
  ).replace(/\bGo\b/g, "GO");
}

/** Whole forms whose label can't be worked out from the id. Null: the plain form. */
const FORM_LABELS: Record<string, string | null> = {
  MEWTWO_A: "Armored",
  // Both Nidoran have a plain form named after the shared species.
  NIDORAN_NORMAL: null,
  DUDUNSPARCE_TWO: "Two-Segment",
  DUDUNSPARCE_THREE: "Three-Segment",
};

/** Form endings that read badly as they are. */
const REST_LABELS: Record<string, string> = {
  GALARIAN: "Galar",
  GALARIAN_STANDARD: "Galar",
  GALARIAN_ZEN: "Galar Zen",
  HISUIAN: "Hisui",
  COPY_2019: "Clone",
  TEN_PERCENT: "10%",
  FIFTY_PERCENT: "50%",
  COMPLETE_TEN_PERCENT: "Complete (10%)",
  COMPLETE_FIFTY_PERCENT: "Complete (50%)",
};

/** Event words in costume forms ("GOFEST_2024_STIARA" → "GO Fest 2024 Stiara"). */
const EVENT_WORDS: Record<string, string> = {
  GOFEST: "GO_FEST",
  GOTOUR: "GO_TOUR",
  WCS: "WORLDS",
  TSHIRT: "T-SHIRT",
  ANNIV: "ANNIVERSARY",
  WILDAREA: "WILD_AREA",
};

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
 * Typos allowed in a query: none under 5 letters (too many short names would match), one for 5
 * or 6 letters, two from 7.
 */
const typosAllowed = (length: number) => (length < 5 ? 0 : length <= 6 ? 1 : 2);

/**
 * How well a query with typos matches a name, after the exact, prefix and contains matches:
 * 4 + the typos when it's close to the whole name ("rachu" → Raichu) or to how the name begins
 * ("pikac" → Pikachu, "charmandr" → Charmander), else -1.
 */
function typoScore(q: string, name: string): number {
  const allowed = typosAllowed(q.length);
  if (allowed === 0) return -1;
  const whole = editDistance(q, name, allowed);
  // The name's start, one letter either side of the query's length (a dropped or extra letter).
  let start = Infinity;
  for (let len = q.length - 1; len <= q.length + 1; len++) {
    if (len < 1 || len > name.length) continue;
    start = Math.min(start, editDistance(q, name.slice(0, len), allowed));
  }
  const best = Math.min(whole, start);
  return best <= allowed ? 4 + best : -1;
}

/**
 * Edits (insert, delete, change, or swap two neighbouring letters) to turn `a` into `b`; any
 * number above `max` is returned as max + 1.
 */
export function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prevPrev: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let d = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d = Math.min(d, prevPrev[j - 2] + 1);
      }
      row.push(d);
      rowMin = Math.min(rowMin, d);
    }
    if (rowMin > max) return max + 1;
    prevPrev = prev;
    prev = row;
  }
  return Math.min(prev[b.length], max + 1);
}

/**
 * Entries matching `query` (name, form or dex number) and `type`, best first: exact name, then
 * names starting with it, then names containing it, then names a few typos away; base forms before other forms, then by dex,
 * then in the game data's own order (Unown A to Z, then ! and ?). Costumes are left out: they're
 * picked from the Costume box once the Pokémon is chosen (see costumeChoices). So are
 * plain entries the game doesn't have (`formOnly`: pick Vivillon's pattern instead) and forms
 * players never see (`unlisted`).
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
    if (entry.costume || entry.formOnly || entry.unlisted) continue;
    if (type && !entry.types.includes(type)) continue;
    const name = fold(entry.name);
    const full = fold(displayName(entry));
    let score: number;
    if (dex !== null) score = entry.dex === dex ? 0 : -1;
    else if (!q) score = 3;
    else if (name === q || full === q) score = 0;
    else if (name.startsWith(q)) score = 1;
    else if (full.includes(q)) score = 2;
    else score = typoScore(q, name);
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

/**
 * The Costume box's choices for a Pokémon (or for one already in a costume): the form that wears
 * them first, then each of its costumes (forms the game data marks `isCostume`, e.g. Pikachu's
 * "Pop Star") in the game data's order. Empty when that form has no costumes. Only these can
 * switch between each other.
 */
export function costumeChoices(entries: readonly PokemonEntry[], id: string): PokemonEntry[] {
  const picked = entries.find((e) => e.id === id);
  if (!picked) return [];
  const forms = entries.filter((e) => e.species === picked.species);
  const wearer = wearerOf(picked, forms);
  const costumes = forms.filter((e) => e.costume && wearerOf(e, forms) === wearer);
  return wearer && costumes.length > 0 ? [wearer, ...costumes] : [];
}

/**
 * The form without a costume that a Pokémon is. For a costume, the first of these that fits:
 * - the form its id starts with ("WOOPER_PALDEA_WINTER_2026_01" is a Paldean Wooper);
 * - for a species the game only has in its forms, the one its id starts with the first letter of
 *   ("SINISTEA_A_HALLOWEEN_2026_01" is an Antique Sinistea);
 * - when its types aren't the plain form's, the form with the same ones ("CORSOLA_SPRING_2026", a
 *   Ghost type, is a Galarian Corsola);
 * - the plain form.
 */
function wearerOf(p: PokemonEntry, forms: readonly PokemonEntry[]): PokemonEntry | undefined {
  if (!p.costume) return p;
  const plain = forms.find((f) => !f.form);
  const others = forms.filter((f) => f.form && !f.costume);
  const initial = (f: PokemonEntry) => `${f.species}_${f.id.charAt(f.species.length + 1)}_`;
  const types = (f: PokemonEntry) => f.types.join();
  return (
    others.find((f) => p.id.startsWith(`${f.id}_`)) ??
    (plain?.formOnly ? others.find((f) => p.id.startsWith(initial(f))) : undefined) ??
    (plain && types(plain) !== types(p) ? others.find((f) => types(f) === types(p)) : undefined) ??
    plain
  );
}

/** Moves whose game id names a form the game doesn't show (Morpeko's two Aura Wheels). */
const MOVE_NAMES: Record<string, string> = {
  AURA_WHEEL_ELECTRIC: "Aura Wheel",
  AURA_WHEEL_DARK: "Aura Wheel",
};

/** "FIRE_SPIN_FAST" → "Fire Spin", "WEATHER_BALL_FIRE" → "Weather Ball Fire". */
export const moveName = (id: string) => MOVE_NAMES[id] ?? titleCase(id.replace(/_FAST$/, ""));
