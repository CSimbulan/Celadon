// Home: the signed-in front page. A summary of what needs doing, open notes grouped by due date,
// priority and tag, and a summary of the accounts. Which sections, tabs and tags it shows by
// default is saved on the owner (`homeSettings`) as what's hidden, so new tags and tabs show.

import { z } from "zod";
import { TRACKED_COUNTS, updatedAtKey, type TrackedCount } from "./accounts";
import { compareNotes, NOTE_TABS, type NotePriority, type NoteTab } from "./notes";

/**
 * Home's sections, in page order: pinned notes, notes, then the trackers (in tab order), then
 * accounts.
 */
export const HOME_SECTIONS = [
  "WORKING_ON",
  "DUE",
  "HIGH",
  "TAGS",
  "LUCKY",
  "BATTLE",
  "WISHLIST",
  "UNOWN",
  "MEDALS",
  "GYMS",
  "ACCOUNTS",
] as const;
export type HomeSection = (typeof HOME_SECTIONS)[number];

export const HOME_SECTION_INFO: Record<HomeSection, { label: string; anchor: string }> = {
  WORKING_ON: { label: "Currently Working On", anchor: "home-working-on" },
  DUE: { label: "Overdue and Due Soon", anchor: "home-due" },
  HIGH: { label: "High Priority", anchor: "home-high" },
  TAGS: { label: "By Tag", anchor: "home-tags" },
  LUCKY: { label: "Lucky Friends", anchor: "home-lucky" },
  BATTLE: { label: "Battle Parties", anchor: "home-battle" },
  WISHLIST: { label: "Wishlist", anchor: "home-wishlist" },
  UNOWN: { label: "Unown", anchor: "home-unown" },
  MEDALS: { label: "Medals", anchor: "home-medals" },
  GYMS: { label: "Gyms", anchor: "home-gyms" },
  ACCOUNTS: { label: "Account Summary", anchor: "home-accounts" },
};

/** Notes due within this many days count as due soon. */
export const DUE_SOON_DAYS = 7;
/** An account none of whose counts changed in this many days is listed as needing an update. */
export const STALE_DAYS = 14;

const DAY = 24 * 60 * 60 * 1000;

export type HomeSettings = {
  hiddenSections: HomeSection[];
  hiddenTabs: NoteTab[];
  hiddenTagIds: string[];
};

export const DEFAULT_HOME_SETTINGS: HomeSettings = {
  hiddenSections: [],
  hiddenTabs: [],
  hiddenTagIds: [],
};

const unique = <T>(list: T[]) => [...new Set(list)];

/** What updateHomeSettings accepts (tag ids are checked against the owner's tags separately). */
export const homeSettingsSchema = z.object({
  hiddenSections: z.array(z.enum(HOME_SECTIONS)).transform(unique),
  hiddenTabs: z.array(z.enum(NOTE_TABS)).transform(unique),
  hiddenTagIds: z.array(z.string()).max(500).transform(unique),
});

type HomeNote = {
  id: string;
  tab: NoteTab;
  priority: NotePriority;
  done: boolean;
  createdAt: string | Date;
  dueAt?: string | Date | null;
  tags: readonly { id: string }[];
};

const time = (value: string | Date) => new Date(value).getTime();
const byDue = (a: HomeNote, b: HomeNote) => time(a.dueAt!) - time(b.dueAt!) || compareNotes(a, b);

/**
 * The open notes on the shown tabs, grouped for Home: `overdue` and `dueSoon` (within
 * DUE_SOON_DAYS, soonest first), `high` (High notes not already in those two) and `byTag` (each
 * tag's open notes). `open` is every one of them, sorted like the notes feed.
 */
export function groupHomeNotes<N extends HomeNote>(
  notes: readonly N[],
  { shownTabs, now }: { shownTabs: ReadonlySet<NoteTab>; now: number },
) {
  const open = notes.filter((n) => !n.done && shownTabs.has(n.tab)).sort(compareNotes);
  const dated = open.filter((n) => n.dueAt).sort(byDue);
  const overdue = dated.filter((n) => time(n.dueAt!) < now);
  const dueSoon = dated.filter((n) => {
    const due = time(n.dueAt!);
    return due >= now && due <= now + DUE_SOON_DAYS * DAY;
  });
  const listed = new Set([...overdue, ...dueSoon].map((n) => n.id));
  const high = open.filter((n) => n.priority === "HIGH" && !listed.has(n.id));
  const byTag = new Map<string, N[]>();
  for (const note of open) {
    for (const tag of note.tags) byTag.set(tag.id, [...(byTag.get(tag.id) ?? []), note]);
  }
  return { open, overdue, dueSoon, high, byTag };
}

type SummaryAccount = {
  id: string;
  bulk: boolean;
} & Record<TrackedCount, number> &
  Partial<Record<`${TrackedCount}UpdatedAt`, string | Date | null>>;

/** The tracked counts added up over the accounts, leaving out bulk ones. */
export function accountTotals(accounts: readonly SummaryAccount[]): Record<TrackedCount, number> {
  const totals = Object.fromEntries(TRACKED_COUNTS.map((k) => [k, 0])) as Record<
    TrackedCount,
    number
  >;
  for (const account of accounts) {
    if (account.bulk) continue;
    for (const key of TRACKED_COUNTS) totals[key] += account[key] ?? 0;
  }
  return totals;
}

/** When any of an account's counts last changed (null: never). */
export function lastCountUpdate(account: SummaryAccount): number | null {
  const times = TRACKED_COUNTS.map((k) => account[updatedAtKey(k)])
    .filter((v): v is string | Date => !!v)
    .map(time);
  return times.length > 0 ? Math.max(...times) : null;
}

/**
 * The accounts (not bulk ones) none of whose counts changed in STALE_DAYS, longest ago first
 * (never-updated ones first of all), with when they last changed. An account added in the last
 * STALE_DAYS isn't stale yet, even if its counts were never changed.
 */
export function staleAccounts<A extends SummaryAccount & { createdAt?: string | Date | null }>(
  accounts: readonly A[],
  now: number,
): { account: A; lastUpdate: number | null }[] {
  const since = now - STALE_DAYS * DAY;
  return accounts
    .filter((a) => !a.bulk && !(a.createdAt && time(a.createdAt) >= since))
    .map((account) => ({ account, lastUpdate: lastCountUpdate(account) }))
    .filter(({ lastUpdate }) => lastUpdate === null || lastUpdate < since)
    .sort((a, b) => (a.lastUpdate ?? 0) - (b.lastUpdate ?? 0));
}
