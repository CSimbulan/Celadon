// pokemon-go-api's `GET /pokemon?full=true` → Celadon's PokemonEntry list. Only the few fields
// Celadon uses are read; anything missing or unexpected is skipped rather than thrown.

import {
  formLabel,
  speciesName,
  type PokemonClass,
  type PokemonEntry,
  type PokemonStats,
} from "../../lib/pokemon";
import { MOVE_NUMBERS } from "../../lib/move-types";
import { parseGameType, type PokemonType } from "../../lib/pokemon-types";

/** One move swap when a Pokémon changes form ("Iron Head becomes Behemoth Blade"). */
type MoveSwap = { existingMoves?: (string | number)[]; replacementMoves?: (string | number)[] };

type ApiVariant = {
  templateId?: string;
  form?: string;
  data?: {
    pokemonSettings?: {
      type?: string;
      type2?: string;
      pokemonClass?: string;
      form?: string;
      stats?: { baseAttack?: number; baseDefense?: number; baseStamina?: number };
      quickMoves?: (string | number)[];
      cinematicMoves?: (string | number)[];
      eliteQuickMove?: (string | number)[];
      eliteCinematicMove?: (string | number)[];
      nonTmQuickMoves?: (string | number)[];
      nonTmCinematicMoves?: (string | number)[];
      shadow?: { shadowChargeMove?: string | number; purifiedChargeMove?: string | number };
      formChange?: {
        availableForm?: string[];
        moveReassignment?: Partial<Record<"quickMoves" | "cinematicMoves", MoveSwap[]>>;
      }[];
    };
    formSettings?: { forms?: { form?: string | number; isCostume?: boolean }[] };
    assetData?: { fileNames?: string[] };
  };
};
type ApiPokemon = ApiVariant & {
  pokemonId?: string;
  dexNumber?: number;
  forms?: ApiVariant[];
};

const CLASSES: Record<string, PokemonClass> = {
  POKEMON_CLASS_LEGENDARY: "LEGENDARY",
  POKEMON_CLASS_MYTHIC: "MYTHIC",
  POKEMON_CLASS_ULTRA_BEAST: "ULTRA_BEAST",
};

function typesOf(variant: ApiVariant): PokemonType[] {
  const settings = variant.data?.pokemonSettings;
  return [parseGameType(settings?.type), parseGameType(settings?.type2)].filter(
    (t): t is PokemonType => t !== null,
  );
}

const strings = (list: unknown): string[] =>
  Array.isArray(list) ? list.filter((m): m is string => typeof m === "string") : [];

/**
 * A list of move ids. Newer moves are listed by number (Zeraora's Plasma Fists is 497), so those
 * become their names; numbers the game data doesn't name are skipped.
 */
const moveIds = (list: unknown): string[] =>
  Array.isArray(list)
    ? list.flatMap((m) =>
        typeof m === "string"
          ? [m]
          : typeof m === "number" && MOVE_NUMBERS[m]
            ? [MOVE_NUMBERS[m]]
            : [],
      )
    : [];

/**
 * Elite moves the game data never ties to a Pokémon, added by form id. Keldeo becomes Resolute
 * only when it knows Secret Sword (from an event or an Elite TM), so neither form lists it.
 * Dialga's and Palkia's Origin Formes have Roar of Time and Spacial Rend, which the game data
 * defines as moves but never lists for either. Kingambit's Kowtow Cleave isn't in the game data
 * at all (its type is added in scripts/move-types.mts).
 */
const EXTRA_ELITE_CHARGED: Record<string, string[]> = {
  KELDEO_RESOLUTE: ["SECRET_SWORD"],
  DIALGA_ORIGIN: ["ROAR_OF_TIME"],
  PALKIA_ORIGIN: ["SPACIAL_REND"],
  KINGAMBIT: ["KOWTOW_CLEAVE"],
};

/**
 * Regular charged moves (a Charged TM teaches them) the game data doesn't list for a Pokémon yet,
 * added by form id: Darkrai learns Foul Play.
 */
const EXTRA_CHARGED: Record<string, string[]> = {
  DARKRAI: ["FOUL_PLAY"],
};

type Details = Pick<PokemonEntry, "stats" | "fastMoves" | "chargedMoves" | "eliteMoves">;

/** Base stats and moves; a form without its own takes `fallback`'s (the base Pokémon's). */
function detailsOf(variant: ApiVariant, fallback?: Details): Details {
  const settings = variant.data?.pokemonSettings;
  const s = settings?.stats;
  const stats: PokemonStats | null =
    s?.baseAttack && s.baseDefense && s.baseStamina
      ? { attack: s.baseAttack, defense: s.baseDefense, stamina: s.baseStamina }
      : null;
  // Moves no TM teaches (Rayquaza's Dragon Ascent) count as elite: they come only from events.
  const eliteFast = [...moveIds(settings?.eliteQuickMove), ...moveIds(settings?.nonTmQuickMoves)];
  const eliteCharged = [
    ...moveIds(settings?.eliteCinematicMove),
    ...moveIds(settings?.nonTmCinematicMoves),
  ];
  // Frustration and Return come only with shadow and purified Pokémon.
  const special = moveIds([
    settings?.shadow?.shadowChargeMove,
    settings?.shadow?.purifiedChargeMove,
  ]);
  const fastMoves = [...new Set([...moveIds(settings?.quickMoves), ...eliteFast])];
  const chargedMoves = [
    ...new Set([...moveIds(settings?.cinematicMoves), ...eliteCharged, ...special]),
  ];
  return {
    stats: stats ?? fallback?.stats ?? null,
    fastMoves: fastMoves.length ? fastMoves : (fallback?.fastMoves ?? []),
    chargedMoves: chargedMoves.length ? chargedMoves : (fallback?.chargedMoves ?? []),
    eliteMoves:
      fastMoves.length || chargedMoves.length
        ? [...new Set([...eliteFast, ...eliteCharged, ...special])]
        : (fallback?.eliteMoves ?? []),
  };
}

type MoveLists = { fast: string[]; charged: string[] };

/**
 * Moves that come only through form changes, which the game data lists in `formChange` rules
 * rather than in the move lists: Zacian's Crowned Sword gets Behemoth Blade (from Iron Head),
 * Kyurem Black gets Freeze Shock, Necrozma Dusk Mane gets Sunsteel Strike. Returns, by form id,
 * the moves each form can know: the ones its own rules swap out, and the ones other forms' rules
 * swap in when changing to it.
 */
function formChangeMoves(variants: { id: string; variant: ApiVariant }[]): Map<string, MoveLists> {
  const byForm = new Map<string, MoveLists>();
  const add = (form: string, kind: keyof MoveLists, moves: string[]) => {
    const lists = byForm.get(form) ?? { fast: [], charged: [] };
    lists[kind].push(...moves);
    byForm.set(form, lists);
  };
  for (const { id, variant } of variants) {
    for (const change of variant.data?.pokemonSettings?.formChange ?? []) {
      for (const [key, kind] of [
        ["quickMoves", "fast"],
        ["cinematicMoves", "charged"],
      ] as const) {
        for (const swap of change.moveReassignment?.[key] ?? []) {
          add(id, kind, moveIds(swap.existingMoves));
          for (const target of strings(change.availableForm)) {
            add(target, kind, moveIds(swap.replacementMoves));
          }
        }
      }
    }
  }
  return byForm;
}

function iconsOf(variant: ApiVariant) {
  const [icon = null, shinyIcon = null] = variant.data?.assetData?.fileNames ?? [];
  return { icon, shinyIcon };
}

/**
 * Event forms the game data doesn't flag isCostume but players see as costumes: their id ends in
 * the event's year (Charizard's "COPY_2019" Clone, Psyduck's "SWIM_2025").
 */
const EVENT_FORM = /_\d{4}$/;
const isCostumeForm = (f: { form?: string | number; isCostume?: boolean }) =>
  !!f.isCostume || (typeof f.form === "string" && EVENT_FORM.test(f.form));

/**
 * Forms the game data has but players never see by that name: the "S" forms of a few legendaries
 * (Raikou, Lugia, Latios…). Unown's S is a letter, so it stays.
 */
const isUnlistedForm = (species: string, form: string) =>
  form === `${species}_S` && species !== "UNOWN";

/**
 * The form id to name a form by. The game numbers some costumes from "_01" even when there's only
 * one ("TANGROWTH_WINTER_2026_01"), so that number is left out: "Winter 2026". It stays when
 * another form differs only by it (Pikachu's "FLYING_01" to "FLYING_04").
 */
function idToName(species: string, form: string, all: ReadonlySet<string>): string {
  const stem = form.replace(/_01$/, "");
  if (stem === form || !stem.startsWith(`${species}_`) || all.has(stem)) return form;
  const another = [...all].some(
    (f) => f !== form && f.startsWith(stem) && /^_\d+$/.test(f.slice(stem.length)),
  );
  return another ? form : stem;
}

/** Every species and form in the API's full list, base form first within each species. */
export function parsePokemonList(list: unknown): PokemonEntry[] {
  if (!Array.isArray(list)) throw new Error("Expected a list of Pokémon");
  const entries: PokemonEntry[] = [];
  for (const raw of list as ApiPokemon[]) {
    const species = raw?.pokemonId;
    const dex = raw?.dexNumber;
    if (typeof species !== "string" || typeof dex !== "number") continue;
    const baseTypes = typesOf(raw);
    if (baseTypes.length === 0) continue;
    const pokemonClass = CLASSES[raw.data?.pokemonSettings?.pokemonClass ?? ""] ?? null;
    const formList = raw.data?.formSettings?.forms ?? [];
    const costumes = new Set(formList.filter(isCostumeForm).map((f) => f.form));
    // A species the game only has in its forms lists real forms but no "_NORMAL" one (Vivillon's
    // patterns, Giratina's Altered and Origin).
    const formOnly =
      formList.some((f) => typeof f.form === "string" && !isCostumeForm(f)) &&
      !formList.some((f) => typeof f.form === "string" && f.form.endsWith("_NORMAL"));
    const name = speciesName(species);
    const baseDetails = detailsOf(raw);
    const first = entries.length;

    entries.push({
      id: species,
      dex,
      species,
      name,
      form: null,
      types: baseTypes,
      pokemonClass,
      costume: false,
      formOnly,
      ...iconsOf(raw),
      ...baseDetails,
    });

    const formId = (v: ApiVariant) => v.form ?? v.data?.pokemonSettings?.form;
    const formIds = new Set((raw.forms ?? []).map(formId).filter((f) => typeof f === "string"));
    const seen = new Set([species]);
    for (const variant of raw.forms ?? []) {
      const form = formId(variant);
      const label = form ? formLabel(species, idToName(species, form, formIds)) : null;
      // "_NORMAL" forms are the base Pokémon again.
      if (!form || !label || seen.has(form)) continue;
      seen.add(form);
      const types = typesOf(variant);
      entries.push({
        id: form,
        dex,
        species,
        name,
        form: label,
        types: types.length > 0 ? types : baseTypes,
        pokemonClass,
        costume: costumes.has(form) || EVENT_FORM.test(form),
        ...(isUnlistedForm(species, form) ? { unlisted: true } : {}),
        ...iconsOf(variant),
        ...detailsOf(variant, baseDetails),
      });
    }

    const extra = formChangeMoves([
      { id: species, variant: raw },
      ...(raw.forms ?? []).map((variant) => ({
        id: formId(variant) ?? "",
        variant,
      })),
    ]);
    for (const entry of entries.slice(first)) {
      const moves = extra.get(entry.id);
      if (!moves) continue;
      entry.fastMoves = [...new Set([...entry.fastMoves, ...moves.fast])];
      entry.chargedMoves = [...new Set([...entry.chargedMoves, ...moves.charged])];
    }
    for (const entry of entries.slice(first)) {
      const added = EXTRA_CHARGED[entry.id];
      if (added) entry.chargedMoves = [...new Set([...entry.chargedMoves, ...added])];
    }
    for (const entry of entries.slice(first)) {
      const added = EXTRA_ELITE_CHARGED[entry.id];
      if (!added) continue;
      entry.chargedMoves = [...new Set([...entry.chargedMoves, ...added])];
      entry.eliteMoves = [...new Set([...entry.eliteMoves, ...added])];
    }
  }
  return entries;
}
