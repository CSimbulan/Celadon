// pokemon-go-api's `GET /pokemon?full=true` → Celadon's PokemonEntry list. Only the few fields
// Celadon uses are read; anything missing or unexpected is skipped rather than thrown.

import { formLabel, speciesName, type PokemonClass, type PokemonEntry } from "../../lib/pokemon";
import { parseGameType, type PokemonType } from "../../lib/pokemon-types";

type ApiVariant = {
  templateId?: string;
  form?: string;
  data?: {
    pokemonSettings?: { type?: string; type2?: string; pokemonClass?: string; form?: string };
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
      });
    }
  }
  return entries;
}
