// Which Pokémon a raid boss is, and its name and picture. Framework-free, like the rest of
// src/server.

import { pokemonImage, uploadedName } from "../../lib/game-images";
import { displayName, type PokemonEntry } from "../../lib/pokemon";
import { bossKey, bossName, parseBossKey, type BossRef, type RaidKind } from "../../lib/raids";
import { UPLOADED_ICONS } from "../pokemon/uploaded-icons";
import type { FeedBoss } from "./parse";

/** A boss as the API gives it. */
export type Boss = {
  key: string;
  kind: RaidKind;
  name: string;
  dex: number;
  imageUrl: string | null;
};

/** The Pokémon list, ready to look bosses up in. */
export type PokemonLookup = {
  byId: ReadonlyMap<string, PokemonEntry>;
  byDex: ReadonlyMap<number, PokemonEntry[]>;
};

const lookups = new WeakMap<readonly PokemonEntry[], PokemonLookup>();
export function pokemonLookup(entries: readonly PokemonEntry[]): PokemonLookup {
  let lookup = lookups.get(entries);
  if (!lookup) {
    const byDex = new Map<number, PokemonEntry[]>();
    for (const e of entries) byDex.set(e.dex, [...(byDex.get(e.dex) ?? []), e]);
    lookup = { byId: new Map(entries.map((e) => [e.id, e])), byDex };
    lookups.set(entries, lookup);
  }
  return lookup;
}

/**
 * The Pokémon a picture's dex number and form are ("ALOLA" → Golem (Alola)), or null when the
 * list has no such form: never its plain Pokémon instead, which is another boss.
 */
function pokemonFor(
  { byDex }: PokemonLookup,
  dex: number,
  form: string | null,
): PokemonEntry | null {
  const forms = byDex.get(dex) ?? [];
  if (!form) return forms.find((e) => !e.form) ?? null;
  const token = form.toUpperCase();
  const byId = forms.find((e) => e.id === `${e.species}_${token}`);
  if (byId) return byId;
  // A few forms' pictures are named another way: the one form with this picture.
  const sameIcon = forms.filter((e) => e.form && e.icon === `pm${dex}.f${form}.icon.png`);
  return sameIcon.length === 1 ? sameIcon[0]! : null;
}

/** "pm76.fALOLA" → dex 76, form "ALOLA". */
function readPicture(picture: string): { dex: number; form: string | null } {
  const [pm, part] = picture.split(".");
  return { dex: Number(pm!.slice(2)), form: part ? part.slice(1) : null };
}

/** Whether a boss's id is a picture's name, for a Pokémon the list didn't have. */
const isPicture = (id: string) => id.startsWith("pm");

/**
 * The key a saved boss goes by now. One saved before its Pokémon was in the list (a new Pokémon's
 * first raids) is under its picture's name; once the list has it, it's that Pokémon.
 */
export function currentKey(lookup: PokemonLookup, key: string): string {
  const ref = parseBossKey(key);
  if (!ref || !isPicture(ref.id)) return key;
  const { dex, form } = readPicture(ref.id);
  const entry = pokemonFor(lookup, dex, form);
  return entry ? bossKey({ id: entry.id, kind: ref.kind }) : key;
}

/** Megas the game's files have that aren't uploaded yet, so they show their plain picture. */
const MEGAS_WITHOUT_PICTURES: Record<number, RaidKind[]> = {
  26: ["MEGA_X", "MEGA_Y"], // Raichu
  121: ["MEGA"], // Starmie
  227: ["MEGA"], // Skarmory
  398: ["MEGA"], // Staraptor
  609: ["MEGA"], // Chandelure
  652: ["MEGA"], // Chesnaught
  655: ["MEGA"], // Delphox
  658: ["MEGA"], // Greninja
  870: ["MEGA"], // Falinks
};

const megaPicture = (dex: number, kind: RaidKind) => uploadedName(`pm${dex}.f${kind}.icon.png`);

/** The kinds of boss a Pokémon can be: Normal, Shadow, and its Megas (or Primal). */
export function raidKindsOf(entry: PokemonEntry): RaidKind[] {
  if (entry.costume) return ["NORMAL"];
  const megas = entry.form
    ? []
    : (["MEGA", "MEGA_X", "MEGA_Y", "PRIMAL"] as const).filter(
        (kind) =>
          UPLOADED_ICONS.has(megaPicture(entry.dex, kind)) ||
          MEGAS_WITHOUT_PICTURES[entry.dex]?.includes(kind),
      );
  return ["NORMAL", "SHADOW", ...megas];
}

/** A boss of a Pokémon in the list. */
function known(entry: PokemonEntry, kind: RaidKind): Boss {
  const mega = megaPicture(entry.dex, kind);
  const icon = kind !== "NORMAL" && UPLOADED_ICONS.has(mega) ? mega : entry.icon;
  return {
    key: bossKey({ id: entry.id, kind }),
    kind,
    name: bossName(kind, displayName(entry)),
    dex: entry.dex,
    imageUrl: icon ? pokemonImage(icon) : null,
  };
}

/**
 * A boss whose Pokémon isn't in the list (a costume in its first raids, say): the feed's name, and
 * its picture, or the plain Pokémon's while its own isn't uploaded.
 */
function unknown(ref: BossRef, name: string): Boss {
  const picture = isPicture(ref.id) ? ref.id : null;
  const dex = picture ? readPicture(picture).dex : 0;
  const icon = picture
    ? [`${picture}.icon.png`, `pm${dex}.icon.png`].find((i) => UPLOADED_ICONS.has(uploadedName(i)))
    : null;
  return {
    key: bossKey(ref),
    kind: ref.kind,
    name,
    dex,
    imageUrl: icon ? pokemonImage(icon) : null,
  };
}

/** A boss by its key, or null if the key isn't one. `name` is used when the list doesn't have it. */
export function bossByKey(lookup: PokemonLookup, key: string, name: string): Boss | null {
  const ref = parseBossKey(currentKey(lookup, key));
  if (!ref) return null;
  const entry = lookup.byId.get(ref.id);
  return entry ? known(entry, ref.kind) : unknown(ref, name || ref.id);
}

/** The feed's bosses, each once, in its order. */
export function currentBosses(
  lookup: PokemonLookup,
  feed: readonly FeedBoss[],
): { tier: string; boss: Boss }[] {
  const seen = new Set<string>();
  return feed.flatMap((f) => {
    const entry = pokemonFor(lookup, f.dex, f.form);
    const boss = entry ? known(entry, f.kind) : unknown({ id: f.picture, kind: f.kind }, f.name);
    if (seen.has(boss.key)) return [];
    seen.add(boss.key);
    return [{ tier: f.tier, boss }];
  });
}
