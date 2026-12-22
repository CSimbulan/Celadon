// Reads ScrapedDuck's raids.json (https://github.com/bigfoott/ScrapedDuck/wiki/Raids): the bosses
// in raids now, as LeekDuck.com lists them. Only what Celadon uses is kept. Which Pokémon each one
// is gets worked out later (bosses.ts), so the saved copy doesn't depend on the Pokémon list.

import { z } from "zod";
import { tierLabel, type RaidKind } from "../../lib/raids";

/** A boss as saved from the feed. */
export type FeedBoss = {
  /** The feed's own name, "Shadow Onix" or "Alolan Golem". */
  name: string;
  /** "5-Star", "Mega" */
  tier: string;
  kind: RaidKind;
  dex: number;
  /** The form or costume in its picture's name ("ALOLA", from "pm76.fALOLA.icon.png"), or null. */
  form: string | null;
  /** Its picture's name without the ending and any Mega part: "pm76.fALOLA", "pm227". */
  picture: string;
};

const entrySchema = z.object({
  name: z.string().trim().min(1).max(100),
  tier: z.string().trim().min(1).max(60),
  image: z.string().max(500),
});

/** "…/pm76.fALOLA.icon.png", "…/pm25.cHOLIDAY_2016.icon.png", "…/pm95.icon.png" */
const PICTURE = /\/pm(\d{1,5})((?:\.[a-z][A-Za-z0-9_]*)*)\.icon\.png(?:\?.*)?$/;

const MEGA_FORMS = new Set<string>(["MEGA", "MEGA_X", "MEGA_Y", "PRIMAL"]);

/** The kind the feed's name says ("Shadow Onix"): Shadow bosses have the plain picture. */
function kindFromName(name: string): RaidKind {
  if (/^Shadow /i.test(name)) return "SHADOW";
  if (/^Primal /i.test(name)) return "PRIMAL";
  if (/^Mega /i.test(name))
    return / X$/.test(name) ? "MEGA_X" : / Y$/.test(name) ? "MEGA_Y" : "MEGA";
  return "NORMAL";
}

function parseBoss(entry: unknown): FeedBoss | null {
  const result = entrySchema.safeParse(entry);
  if (!result.success) return null;
  const { name, tier, image } = result.data;
  const m = PICTURE.exec(image);
  if (!m) return null;
  // The first part starting f (form) or c (costume); "g2" (female) and "s" (shiny) don't matter.
  const part = m[2]!.split(".").find((p) => /^[fc]./.test(p));
  const token = part ? part.slice(1) : null;
  const mega = token && MEGA_FORMS.has(token.toUpperCase());
  const form = !token || mega || token.toUpperCase() === "NORMAL" ? null : token;
  return {
    name,
    tier: tierLabel(tier) || tier,
    kind: mega ? (token.toUpperCase() as RaidKind) : kindFromName(name),
    dex: Number(m[1]),
    form,
    picture: form ? `pm${m[1]}.${part}` : `pm${m[1]}`,
  };
}

/** The feed's bosses, in its order. Entries it can't read are left out; throws if it isn't a list. */
export function parseRaidFeed(data: unknown): FeedBoss[] {
  if (!Array.isArray(data)) throw new Error("The raid feed isn't a list");
  const bosses = data.map(parseBoss);
  const unread = bosses.filter((b) => !b).length;
  if (unread) console.warn(`[raids] Left out ${unread} raid bosses the feed gave in another shape`);
  return bosses.filter((b) => b !== null);
}
