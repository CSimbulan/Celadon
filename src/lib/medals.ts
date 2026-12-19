// Medals: a built-in catalog (pokemon-go-api doesn't serve medals), each with its bronze, silver,
// gold and platinum targets. The owner can correct a built-in medal's targets or add medals of
// their own (stored per user, see MedalDefinition); progress is a number per account and medal,
// and the tier and the bar to the next tier are worked out from it.
//
// The targets match the Pokémon GO Fandom wiki's Medals page (checked December 2026); the owner
// can fix any of them in the app.

import { z } from "zod";
import { POKEMON_TYPES, type PokemonType } from "./pokemon-types";

export const MEDAL_TIERS = ["BRONZE", "SILVER", "GOLD", "PLATINUM"] as const;
export type MedalTier = (typeof MEDAL_TIERS)[number];

/** Badge colors. Each text color keeps 4.5:1 on its background (tested). */
export const TIER_INFO: Record<MedalTier, { label: string; background: string; text: string }> = {
  BRONZE: { label: "Bronze", background: "#d7a476", text: "#3a2408" },
  SILVER: { label: "Silver", background: "#c9ced6", text: "#1f2937" },
  GOLD: { label: "Gold", background: "#d4af37", text: "#2a1f00" },
  PLATINUM: { label: "Platinum", background: "#b9dff0", text: "#0f2a36" },
};

export const MEDAL_CATEGORIES = [
  "ACTIVITY",
  "BATTLE",
  "POKEDEX",
  "TYPE",
  "CUSTOM",
  "LEGACY",
] as const;
export type MedalCategory = (typeof MEDAL_CATEGORIES)[number];

export const CATEGORY_LABELS: Record<MedalCategory, string> = {
  ACTIVITY: "Activity",
  BATTLE: "Battle",
  POKEDEX: "Pokédex",
  TYPE: "Type",
  CUSTOM: "My Medals",
  LEGACY: "Legacy",
};

/**
 * Legacy 50: a one-rank medal the game gave in 2025, showing the level the trainer had (41 to 50).
 * An account has it or not; its entry's count is that level (`LEGACY_LEVELS`), so every level is
 * Platinum (its targets are all 41) and it counts with the other Platinum medals.
 */
export const LEGACY_MEDAL_KEY = "LEGACY_50";
export const LEGACY_LEVELS = [41, 42, 43, 44, 45, 46, 47, 48, 49, 50] as const;
export const isLegacyMedal = (key: string) => key === LEGACY_MEDAL_KEY;

/**
 * Legacy 50's colors behind its white number: teal for 41 to 49, red for 50 (as in the game). The
 * `light` shade is the disc's rim; the number sits on `dark`, which keeps 4.5:1 with white (tested).
 */
export const legacyColors = (level: number) =>
  level === 50 ? { light: "#e5484d", dark: "#c62828" } : { light: "#3fb8a8", dark: "#0f766e" };

export const legacyLevelSchema = z
  .number({ error: "Pick a level" })
  .int("Pick a level from 41 to 50")
  .min(41, "Pick a level from 41 to 50")
  .max(50, "Pick a level from 41 to 50");

/** Legacy 50's entry as saved: a level (41 to 50) or nothing; null when it isn't one of those. */
export function legacyEntry(entry: {
  progress?: number | null;
  tier?: MedalTier | null;
}): MedalEntry | null {
  if (!entry.progress && !entry.tier) return NO_ENTRY;
  const level = legacyLevelSchema.safeParse(entry.progress);
  return level.success ? { progress: level.data, tier: null } : null;
}

/** Bronze, silver, gold and platinum targets, rising. */
export type MedalTargets = [number, number, number, number];

export type Medal = {
  key: string;
  name: string;
  description: string;
  category: MedalCategory;
  targets: MedalTargets;
};

type Row = [key: string, name: string, description: string, targets: MedalTargets];

const ACTIVITY: Row[] = [
  ["JOGGER", "Jogger", "Kilometers walked", [10, 100, 1000, 10000]],
  ["COLLECTOR", "Collector", "Pokémon caught", [30, 500, 2000, 50000]],
  ["SCIENTIST", "Scientist", "Pokémon evolved", [3, 20, 200, 2000]],
  ["BREEDER", "Breeder", "Eggs hatched", [10, 100, 500, 2500]],
  ["BACKPACKER", "Backpacker", "PokéStops visited", [100, 1000, 2000, 50000]],
  ["SIGHTSEER", "Sightseer", "Unique PokéStops visited", [10, 100, 1000, 2000]],
  ["FISHER", "Fisher", "Big Magikarp caught", [3, 50, 300, 1000]],
  ["YOUNGSTER", "Youngster", "Tiny Rattata caught", [3, 50, 300, 1000]],
  ["PIKACHU_FAN", "Pikachu Fan", "Pikachu caught", [3, 50, 300, 1000]],
  ["TINY_COLLECTOR", "Tiny Pokémon Collector", "XXS Pokémon caught", [5, 25, 100, 500]],
  ["JUMBO_COLLECTOR", "Jumbo Pokémon Collector", "XXL Pokémon caught", [5, 25, 100, 500]],
  ["VIVILLON_COLLECTOR", "Vivillon Collector", "Vivillon patterns caught", [1, 5, 10, 18]],
  ["POKEMON_RANGER", "Pokémon Ranger", "Field Research tasks completed", [10, 100, 1000, 2500]],
  ["BERRY_MASTER", "Berry Master", "Berries fed to Pokémon at Gyms", [10, 100, 1000, 15000]],
  ["GYM_LEADER", "Gym Leader", "Hours Pokémon defended Gyms", [10, 100, 1000, 15000]],
  ["GENTLEMAN", "Gentleman", "Pokémon traded", [10, 100, 1000, 2500]],
  ["PILOT", "Pilot", "Total distance of trades (km)", [1000, 100000, 1000000, 10000000]],
  ["IDOL", "Idol", "Best Friends", [1, 2, 3, 20]],
  ["BEST_BUDDY", "Best Buddy", "Best Buddy Pokémon", [1, 10, 100, 200]],
  ["FRIEND_FINDER", "Friend Finder", "Trainers referred", [1, 10, 20, 50]],
  ["LIFE_OF_THE_PARTY", "Life of the Party", "Party Challenges completed", [10, 50, 100, 200]],
  ["CAMERAMAN", "Cameraman", "Surprise encounters in snapshots", [10, 50, 200, 400]],
  ["PURIFIER", "Purifier", "Shadow Pokémon purified", [5, 50, 500, 1000]],
  ["SUCCESSOR", "Successor", "Mega Evolutions", [1, 50, 500, 1000]],
  ["MEGA_EVOLUTION_GURU", "Mega Evolution Guru", "Unique Pokémon Mega Evolved", [1, 24, 36, 46]],
  ["UNOWN", "Unown", "Unown forms caught", [3, 10, 26, 28]],
  ["PICNICKER", "Picnicker", "Pokémon caught by others at your Lures", [5, 25, 500, 2500]],
  ["EXPERT_NAVIGATOR", "Expert Navigator", "Routes completed", [10, 50, 200, 600]],
  ["TRIATHLETE", "Triathlete", "7-day streaks completed", [1, 10, 50, 100]],
  ["SHOWCASE_STAR", "Showcase Star", "PokéStop Showcases won", [1, 10, 50, 100]],
  ["WAYFARER", "Wayfarer", "Wayfarer agreements", [50, 500, 1000, 1500]],
  ["COMMUNITY_MEMBER", "Community Member", "Campfire event check-ins", [1, 20, 50, 100]],
];

const BATTLE: Row[] = [
  ["BATTLE_GIRL", "Battle Girl", "Gym battles won", [10, 100, 1000, 4000]],
  ["ACE_TRAINER", "Ace Trainer", "Team Leader battles won", [10, 100, 1000, 2000]],
  ["CHAMPION", "Champion", "Non-legendary raids won", [10, 100, 1000, 2000]],
  ["RISING_STAR", "Rising Star", "Unique raid bosses defeated", [2, 10, 50, 150]],
  ["RISING_STAR_DUO", "Rising Star Duo", "Raids won with a friend", [10, 100, 1000, 2000]],
  ["RAID_EXPERT", "Raid Expert", "Raid achievements earned", [1, 50, 200, 500]],
  ["BATTLE_LEGEND", "Battle Legend", "Legendary raids won", [10, 100, 1000, 2000]],
  ["HERO", "Hero", "Team GO Rocket Grunts defeated", [10, 100, 1000, 2000]],
  ["ULTRA_HERO", "Ultra Hero", "Times Giovanni defeated", [1, 5, 20, 50]],
  ["GREAT_LEAGUE", "Great League Veteran", "Great League battles won", [5, 50, 200, 1000]],
  ["ULTRA_LEAGUE", "Ultra League Veteran", "Ultra League battles won", [5, 50, 200, 1000]],
  ["MASTER_LEAGUE", "Master League Veteran", "Master League battles won", [5, 50, 200, 1000]],
];

const POKEDEX: Row[] = [
  ["KANTO", "Kanto", "Kanto Pokémon registered", [5, 50, 100, 151]],
  ["JOHTO", "Johto", "Johto Pokémon registered", [5, 30, 70, 100]],
  ["HOENN", "Hoenn", "Hoenn Pokémon registered", [5, 40, 90, 135]],
  ["SINNOH", "Sinnoh", "Sinnoh Pokémon registered", [5, 30, 80, 107]],
  ["UNOVA", "Unova", "Unova Pokémon registered", [5, 50, 100, 156]],
  ["KALOS", "Kalos", "Kalos Pokémon registered", [5, 25, 50, 72]],
  ["ALOLA", "Alola", "Alola Pokémon registered", [5, 25, 50, 86]],
  ["GALAR", "Galar", "Galar Pokémon registered", [5, 25, 50, 89]],
  ["HISUI", "Hisui", "Hisui Pokémon registered", [1, 3, 5, 7]],
  ["PALDEA", "Paldea", "Paldea Pokémon registered", [5, 30, 80, 103]],
];

/** The type medals' names, as the game calls them. */
const TYPE_MEDALS: Record<PokemonType, string> = {
  NORMAL: "Schoolkid",
  FIRE: "Kindler",
  WATER: "Swimmer",
  GRASS: "Gardener",
  ELECTRIC: "Rocker",
  ICE: "Skier",
  FIGHTING: "Black Belt",
  POISON: "Punk Girl",
  GROUND: "Ruin Maniac",
  FLYING: "Bird Keeper",
  PSYCHIC: "Psychic",
  BUG: "Bug Catcher",
  ROCK: "Hiker",
  GHOST: "Hex Maniac",
  DRAGON: "Dragon Tamer",
  DARK: "Delinquent",
  STEEL: "Depot Agent",
  FAIRY: "Fairy Tale Girl",
};

const medalsOf = (category: MedalCategory, rows: Row[]): Medal[] =>
  rows.map(([key, name, description, targets]) => ({ key, name, description, category, targets }));

/** Every built-in medal, by category, in the order they're shown. */
export const BUILT_IN_MEDALS: readonly Medal[] = [
  ...medalsOf("ACTIVITY", ACTIVITY),
  ...medalsOf("BATTLE", BATTLE),
  ...medalsOf("POKEDEX", POKEDEX),
  ...POKEMON_TYPES.map((type): Medal => ({
    key: `TYPE_${type}`,
    name: TYPE_MEDALS[type],
    description: `${type[0]}${type.slice(1).toLowerCase()}-type Pokémon caught`,
    category: "TYPE",
    targets: [10, 50, 200, 2500],
  })),
  {
    key: LEGACY_MEDAL_KEY,
    name: "Legacy 50",
    description: "Given in 2025 for the level reached, 41 to 50",
    category: "LEGACY",
    targets: [41, 41, 41, 41],
  },
];

export const BUILT_IN_KEYS = new Set(BUILT_IN_MEDALS.map((m) => m.key));

/** The tier reached at `progress` (null below bronze). */
export function tierOf(targets: readonly number[], progress: number): MedalTier | null {
  let tier: MedalTier | null = null;
  MEDAL_TIERS.forEach((t, i) => {
    if (progress >= targets[i]!) tier = t;
  });
  return tier;
}

/** An account's entry on a medal: a count, or only a tier picked without one. */
export type MedalEntry = { progress: number | null; tier: MedalTier | null };

/** No entry: no count and no tier. */
export const NO_ENTRY: MedalEntry = { progress: null, tier: null };

/** The tier an entry reaches: from its count when it has one, else the tier picked. */
export const entryTier = (targets: readonly number[], entry: MedalEntry): MedalTier | null =>
  entry.progress != null ? tierOf(targets, entry.progress) : entry.tier;

/**
 * The next tier and how far along to it, 0 to 1 (from the last tier reached, or 0). Null once
 * platinum is reached.
 */
export function nextTier(
  targets: readonly number[],
  progress: number,
): { tier: MedalTier; target: number; fraction: number } | null {
  const i = targets.findIndex((t) => progress < t);
  if (i === -1) return null;
  const from = i === 0 ? 0 : targets[i - 1]!;
  const target = targets[i]!;
  return { tier: MEDAL_TIERS[i]!, target, fraction: (progress - from) / (target - from) };
}

export const PROGRESS_MAX = 1_000_000_000;
/** The most medals of their own one person can add. */
export const CUSTOM_MEDAL_LIMIT = 100;
export const MEDAL_NAME_MAX = 40;
export const MEDAL_DESCRIPTION_MAX = 80;

export const progressSchema = z
  .number({ error: "Enter a number" })
  .int("Use a whole number")
  .min(0, "Can't be negative")
  .max(PROGRESS_MAX, "That's too big");

/** A typed count as a number: commas and spaces are ignored, and blank is 0 (NaN if not a number). */
export function parseProgress(text: string): number {
  const clean = text.replace(/[,\s]/g, "");
  return clean === "" ? 0 : Number(clean);
}

/** What's wrong with a typed count, or null when it's fine. */
export function progressProblem(text: string): string | null {
  const parsed = progressSchema.safeParse(parseProgress(text));
  return parsed.success ? null : (parsed.error.issues[0]?.message ?? "Enter a number");
}

export const targetsSchema = z
  .array(
    z
      .number({ error: "Enter a number" })
      .int("Use whole numbers")
      .min(1, "Targets start at 1")
      .max(PROGRESS_MAX, "That's too big"),
  )
  .length(4, "Give bronze, silver, gold and platinum")
  .refine((t) => t.every((v, i) => i === 0 || v > t[i - 1]!), {
    message: "Each tier's target must be higher than the one before",
  })
  .transform((t) => t as MedalTargets);

/** A medal of the owner's own. */
export const customMedalSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Give it a name")
    .max(MEDAL_NAME_MAX, `Use at most ${MEDAL_NAME_MAX} characters`),
  description: z
    .string()
    .trim()
    .max(MEDAL_DESCRIPTION_MAX, `Use at most ${MEDAL_DESCRIPTION_MAX} characters`),
  targets: targetsSchema,
});
