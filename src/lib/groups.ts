// Account groups, shared by the client and the server: validation, colors and how an ordered
// account list splits into the boxes the card pages draw. Label colors keep at least 4.5:1
// contrast with their text (tested in groups.test.ts).

import { z } from "zod";
import { cleanName } from "./names";
import type { Team } from "./teams";

export const GROUP_NAME_MAX = 30;
export const GROUP_TAG_MAX = 20;
export const GROUP_TAGS_MAX = 10;
/** The most groups one person can have. */
export const GROUP_LIMIT = 100;

export const GROUP_COLORS = [
  "BLUE",
  "RED",
  "AMBER",
  "GREEN",
  "PURPLE",
  "TEAL",
  "PINK",
  "SLATE",
] as const;
export type GroupColor = (typeof GROUP_COLORS)[number];

export type GroupColorInfo = { label: string; background: string; text: string };

export const GROUP_COLOR_INFO: Record<GroupColor, GroupColorInfo> = {
  BLUE: { label: "Blue", background: "#1e40af", text: "#ffffff" },
  RED: { label: "Red", background: "#991b1b", text: "#ffffff" },
  AMBER: { label: "Amber", background: "#b45309", text: "#ffffff" },
  GREEN: { label: "Green", background: "#166534", text: "#ffffff" },
  PURPLE: { label: "Purple", background: "#6b21a8", text: "#ffffff" },
  TEAL: { label: "Teal", background: "#115e59", text: "#ffffff" },
  PINK: { label: "Pink", background: "#9d174d", text: "#ffffff" },
  SLATE: { label: "Slate", background: "#334155", text: "#ffffff" },
};

/** Darker team colors for groups whose accounts are all on one team. */
export const TEAM_GROUP_COLORS: Record<Exclude<Team, "NONE">, GroupColorInfo> = {
  MYSTIC: { label: "Mystic", background: "#1e3a8a", text: "#ffffff" },
  VALOR: { label: "Valor", background: "#7f1d1d", text: "#ffffff" },
  INSTINCT: { label: "Instinct", background: "#a16207", text: "#ffffff" },
};

export type GroupLike = { id: string; name: string; color?: GroupColor | null };

/**
 * A group's box color: the color picked for it, else the darker team color when every member
 * is on the same team, else null (a neutral border).
 */
export function groupColor(
  group: Pick<GroupLike, "color">,
  members: readonly { team: Team }[],
): GroupColorInfo | null {
  if (group.color) return GROUP_COLOR_INFO[group.color];
  const team = members[0]?.team;
  if (!team || team === "NONE" || members.some((m) => m.team !== team)) return null;
  return TEAM_GROUP_COLORS[team];
}

/** Tags trimmed, empty ones dropped, duplicates (ignoring case) dropped, first spelling kept. */
export function cleanTags(tags: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of tags) {
    const tag = cleanName(raw);
    const key = tag.toLowerCase();
    if (!tag || seen.has(key)) continue;
    seen.add(key);
    out.push(tag);
  }
  return out;
}

const tagsSchema = z
  .array(z.string())
  .transform(cleanTags)
  .refine((tags) => tags.every((t) => t.length <= GROUP_TAG_MAX), {
    message: `Keep each tag to ${GROUP_TAG_MAX} characters`,
  })
  .refine((tags) => tags.length <= GROUP_TAGS_MAX, {
    message: `Use at most ${GROUP_TAGS_MAX} tags`,
  });

export const groupPatchSchema = z.object({
  name: z
    .string()
    .overwrite(cleanName)
    .min(1, "Enter a name")
    .max(GROUP_NAME_MAX, `Use at most ${GROUP_NAME_MAX} characters`)
    .optional(),
  tags: tagsSchema.optional(),
  favorite: z.boolean().optional(),
  color: z.enum(GROUP_COLORS).nullable().optional(),
});
export type GroupPatch = z.infer<typeof groupPatchSchema>;

export const newGroupSchema = groupPatchSchema.extend({
  name: groupPatchSchema.shape.name.unwrap(),
});

/** The first problem with a group name, or null if it's fine. */
export function groupNameError(value: string): string | null {
  const result = newGroupSchema.shape.name.safeParse(value);
  return result.success ? null : (result.error.issues[0]?.message ?? "Invalid name");
}

/** Favorites first, then by name. */
export function sortGroups<T extends { name: string; favorite: boolean }>(
  groups: readonly T[],
): T[] {
  return [...groups].sort(
    (a, b) =>
      Number(b.favorite) - Number(a.favorite) ||
      a.name.localeCompare(b.name, "en", { sensitivity: "base" }),
  );
}

/** One unit on a card page: an ungrouped account, or consecutive accounts of one group. */
export type AccountRun<A> =
  | { kind: "single"; id: string; accounts: [A] }
  | { kind: "group"; id: string; groupId: string; accounts: A[] };

/** Splits accounts (already in page order) into runs; `groupId`s that aren't known are ignored. */
export function groupRuns<A extends { id: string; groupId?: string | null }>(
  accounts: readonly A[],
  knownGroupIds?: ReadonlySet<string>,
): AccountRun<A>[] {
  const runs: AccountRun<A>[] = [];
  for (const account of accounts) {
    const groupId =
      account.groupId && (!knownGroupIds || knownGroupIds.has(account.groupId))
        ? account.groupId
        : null;
    const last = runs[runs.length - 1];
    if (groupId && last?.kind === "group" && last.groupId === groupId) {
      last.accounts.push(account);
    } else if (groupId) {
      runs.push({ kind: "group", id: `run:${account.id}`, groupId, accounts: [account] });
    } else {
      runs.push({ kind: "single", id: account.id, accounts: [account] });
    }
  }
  return runs;
}

/**
 * Groups in the order their first account appears in `accounts` (already in page order), then
 * groups with no accounts, in their given order.
 */
export function groupsInOrder<G extends { id: string }>(
  groups: readonly G[],
  accounts: readonly { groupId?: string | null }[],
): G[] {
  const byId = new Map(groups.map((g) => [g.id, g]));
  const seen = new Set<string>();
  const ordered: G[] = [];
  for (const { groupId } of accounts) {
    const group = groupId ? byId.get(groupId) : undefined;
    if (group && !seen.has(group.id)) {
      seen.add(group.id);
      ordered.push(group);
    }
  }
  return [...ordered, ...groups.filter((g) => !seen.has(g.id))];
}
