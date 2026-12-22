// Raid bosses, for the Rising Star Tracker (/tools/risingstar): what counts as one boss, its key,
// name and order. Shared by client and server; where the current bosses come from is in
// src/server/raids/.

import { z } from "zod";

/**
 * The versions of a Pokémon that are bosses of their own, in the order they're listed. NORMAL is
 * the Pokémon as it is (a form, like Alolan Golem, is a Pokémon id of its own).
 */
export const RAID_KINDS = ["NORMAL", "SHADOW", "MEGA", "MEGA_X", "MEGA_Y", "PRIMAL"] as const;
export type RaidKind = (typeof RAID_KINDS)[number];

export const RAID_KIND_LABELS: Record<RaidKind, string> = {
  NORMAL: "Normal",
  SHADOW: "Shadow",
  MEGA: "Mega",
  MEGA_X: "Mega X",
  MEGA_Y: "Mega Y",
  PRIMAL: "Primal",
};

/** The most raid bosses one account can have checked: far more than the game has. */
export const RAIDED_LIMIT = 2000;

/**
 * One boss: a Pokémon and its kind. Two bosses are the same when their keys are:
 * "GOLEM_ALOLA", "ONIX|SHADOW", "CHARIZARD|MEGA_X".
 */
export type BossRef = {
  /**
   * The Pokémon's id, or for one Celadon's Pokémon list doesn't have yet, the start of its
   * picture's file name ("pm1025.fTERASTAL"): lowercase, so it's never mistaken for an id.
   */
  id: string;
  kind: RaidKind;
};

const KEY = /^([A-Z0-9_]{1,80}|pm\d{1,5}(?:\.[a-z][A-Za-z0-9_]{1,60})?)(?:\|([A-Z_]+))?$/;

export const bossKey = ({ id, kind }: BossRef) => (kind === "NORMAL" ? id : `${id}|${kind}`);

/** A key's Pokémon and kind, or null if it isn't one. */
export function parseBossKey(key: string): BossRef | null {
  const m = KEY.exec(key);
  if (!m) return null;
  const kind = (m[2] ?? "NORMAL") as RaidKind;
  // "ONIX|NORMAL" would be a second key for Onix.
  if (!RAID_KINDS.includes(kind) || m[2] === "NORMAL") return null;
  return { id: m[1]!, kind };
}

export const bossKeySchema = z
  .string()
  .refine((key) => parseBossKey(key) !== null, "That isn't a raid boss");

/** "Shadow Onix", "Mega Charizard X", "Golem (Alola)": `name` is the Pokémon's own. */
export function bossName(kind: RaidKind, name: string): string {
  if (kind === "NORMAL") return name;
  if (kind === "MEGA_X") return `Mega ${name} X`;
  if (kind === "MEGA_Y") return `Mega ${name} Y`;
  return `${RAID_KIND_LABELS[kind]} ${name}`;
}

/** Raided bosses in Pokédex order, a Pokémon's forms and kinds side by side. */
export function compareRaided(
  a: { dex: number; key: string; kind: RaidKind },
  b: { dex: number; key: string; kind: RaidKind },
): number {
  const id = (key: string) => key.split("|")[0]!;
  return (
    a.dex - b.dex ||
    id(a.key).localeCompare(id(b.key)) ||
    RAID_KINDS.indexOf(a.kind) - RAID_KINDS.indexOf(b.kind)
  );
}

/** "3-Star Raids" → "3-Star": a raid level as the feed gives it, without "Raids". */
export const tierLabel = (tier: string) => tier.replace(/\s*Raids?$/i, "").trim();

/** Where a raid level goes: 5-Star, Mega, then fewer stars; ones not seen before come first. */
function tierRank(tier: string): number {
  const stars = /^(\d)-Star$/i.exec(tier);
  if (stars) return Number(stars[1]) >= 5 ? 1 : 10 - Number(stars[1]);
  return tier === "Mega" ? 2 : 0;
}

/** Current bosses by raid level, hardest first, then the Shadow ones the same way. */
export function bossGroups<B extends { tier: string; boss: { kind: RaidKind } }>(
  bosses: readonly B[],
): { label: string; bosses: B[] }[] {
  const groups = new Map<string, { label: string; rank: number; bosses: B[] }>();
  for (const b of bosses) {
    const shadow = b.boss.kind === "SHADOW";
    const label = shadow ? `Shadow ${b.tier}` : b.tier;
    const group = groups.get(label) ?? {
      label,
      rank: tierRank(b.tier) + (shadow ? 100 : 0),
      bosses: [],
    };
    group.bosses.push(b);
    groups.set(label, group);
  }
  return [...groups.values()]
    .sort((a, b) => a.rank - b.rank)
    .map(({ label, bosses: list }) => ({ label, bosses: list }));
}
