// pokemon-go-api's `GET /pokemon?full=true` → Celadon's PokemonEntry list. Only the few fields
// Celadon uses are read; anything missing or unexpected is skipped rather than thrown.

import {
  formLabel,
  speciesName,
  type PokemonClass,
  type PokemonEntry,
  type PokemonStats,
} from "../../lib/pokemon";
import { parseGameType, type PokemonType } from "../../lib/pokemon-types";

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
      quickMoves?: string[];
      cinematicMoves?: string[];
      eliteQuickMove?: string[];
      eliteCinematicMove?: string[];
      shadow?: { shadowChargeMove?: string; purifiedChargeMove?: string };
    };
    formSettings?: { forms?: { form?: string; isCostume?: boolean }[] };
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

type Details = Pick<PokemonEntry, "stats" | "fastMoves" | "chargedMoves" | "eliteMoves">;

/** Base stats and moves; a form without its own takes `fallback`'s (the base Pokémon's). */
function detailsOf(variant: ApiVariant, fallback?: Details): Details {
  const settings = variant.data?.pokemonSettings;
  const s = settings?.stats;
  const stats: PokemonStats | null =
    s?.baseAttack && s.baseDefense && s.baseStamina
      ? { attack: s.baseAttack, defense: s.baseDefense, stamina: s.baseStamina }
      : null;
  const eliteFast = strings(settings?.eliteQuickMove);
  const eliteCharged = strings(settings?.eliteCinematicMove);
  // Frustration and Return come only with shadow and purified Pokémon.
  const special = strings([
    settings?.shadow?.shadowChargeMove,
    settings?.shadow?.purifiedChargeMove,
  ]);
  const fastMoves = [...new Set([...strings(settings?.quickMoves), ...eliteFast])];
  const chargedMoves = [
    ...new Set([...strings(settings?.cinematicMoves), ...eliteCharged, ...special]),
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

function iconsOf(variant: ApiVariant) {
  const [icon = null, shinyIcon = null] = variant.data?.assetData?.fileNames ?? [];
  return { icon, shinyIcon };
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
    const costumes = new Set(
      (raw.data?.formSettings?.forms ?? []).filter((f) => f.isCostume).map((f) => f.form),
    );
    const name = speciesName(species);
    const baseDetails = detailsOf(raw);

    entries.push({
      id: species,
      dex,
      species,
      name,
      form: null,
      types: baseTypes,
      pokemonClass,
      costume: false,
      ...iconsOf(raw),
      ...baseDetails,
    });

    const seen = new Set([species]);
    for (const variant of raw.forms ?? []) {
      const form = variant.form ?? variant.data?.pokemonSettings?.form;
      const label = formLabel(species, form);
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
        costume: costumes.has(form),
        ...iconsOf(variant),
        ...detailsOf(variant, baseDetails),
      });
    }
  }
  return entries;
}
