import { describe, expect, it } from "vitest";
import {
  accountTotals,
  groupHomeNotes,
  homeSettingsSchema,
  lastCountUpdate,
  staleAccounts,
} from "./home";
import { NOTE_TABS, type NotePriority, type NoteTab } from "./notes";

const NOW = new Date("2026-12-05T12:00:00Z").getTime();
const DAY = 24 * 60 * 60 * 1000;
const at = (days: number) => new Date(NOW + days * DAY).toISOString();

let next = 0;
function note(
  fields: Partial<{
    tab: NoteTab;
    priority: NotePriority;
    done: boolean;
    dueAt: string | null;
    tags: string[];
  }> = {},
) {
  next += 1;
  return {
    id: `n${next}`,
    tab: fields.tab ?? "GENERAL",
    priority: fields.priority ?? "NORMAL",
    done: fields.done ?? false,
    dueAt: fields.dueAt ?? null,
    createdAt: at(-next),
    tags: (fields.tags ?? []).map((id) => ({ id })),
  };
}

const ALL_TABS = new Set(NOTE_TABS);
const ids = (list: { id: string }[]) => list.map((n) => n.id);

describe("groupHomeNotes", () => {
  it("splits open notes into overdue, due soon and High, soonest first", () => {
    const late = note({ dueAt: at(-2) });
    const veryLate = note({ dueAt: at(-5), priority: "HIGH" });
    const soon = note({ dueAt: at(3) });
    const tomorrow = note({ dueAt: at(1) });
    const later = note({ dueAt: at(10), priority: "HIGH" });
    const high = note({ priority: "HIGH" });
    const done = note({ dueAt: at(-1), done: true, priority: "HIGH" });
    const plain = note();

    const g = groupHomeNotes([late, veryLate, soon, tomorrow, later, high, done, plain], {
      shownTabs: ALL_TABS,
      now: NOW,
    });
    expect(ids(g.overdue)).toEqual([veryLate.id, late.id]);
    expect(ids(g.dueSoon)).toEqual([tomorrow.id, soon.id]);
    // High notes already listed above aren't repeated; ones due later are.
    expect(ids(g.high)).toEqual([later.id, high.id]);
    expect(g.open).toHaveLength(7);
    expect(ids(g.open)).not.toContain(done.id);
  });

  it("lists each tag's open notes and leaves out hidden tabs", () => {
    const a = note({ tags: ["trade", "medal"] });
    const b = note({ tags: ["trade"], tab: "GYMS" });
    const c = note({ tags: ["trade"], done: true });
    const g = groupHomeNotes([a, b, c], {
      shownTabs: new Set(NOTE_TABS.filter((t) => t !== "GYMS")),
      now: NOW,
    });
    expect(ids(g.byTag.get("trade")!)).toEqual([a.id]);
    expect(ids(g.byTag.get("medal")!)).toEqual([a.id]);
    expect(g.open).toHaveLength(1);
  });
});

describe("account summary", () => {
  const account = (
    id: string,
    counts: Partial<Record<"coins" | "raidPasses" | "rareCandy", number>>,
    updated: Partial<Record<"coinsUpdatedAt" | "raidPassesUpdatedAt", string | null>> = {},
    bulk = false,
  ) => ({
    id,
    bulk,
    coins: counts.coins ?? 0,
    raidPasses: counts.raidPasses ?? 0,
    remoteRaidPasses: 0,
    maxParticles: 0,
    rareCandy: counts.rareCandy ?? 0,
    rareCandyXl: 0,
    ...updated,
  });

  it("adds up counts, leaving out bulk accounts", () => {
    expect(
      accountTotals([
        account("a", { coins: 100, raidPasses: 2 }),
        account("b", { coins: 50, rareCandy: 12 }),
        account("c", { coins: 1000, rareCandy: 99 }, {}, true),
      ]),
    ).toEqual({
      coins: 150,
      raidPasses: 2,
      remoteRaidPasses: 0,
      maxParticles: 0,
      rareCandy: 12,
      rareCandyXl: 0,
    });
  });

  it("lists accounts whose counts haven't changed lately, never-updated first", () => {
    const fresh = account("fresh", {}, { coinsUpdatedAt: at(-20), raidPassesUpdatedAt: at(-1) });
    const old = account("old", {}, { coinsUpdatedAt: at(-30) });
    const older = account("older", {}, { coinsUpdatedAt: at(-60) });
    const never = account("never", {});
    const bulk = account("bulk", {}, {}, true);
    const added = { ...account("added", {}), createdAt: at(-3) };
    const addedLongAgo = { ...account("addedLongAgo", {}), createdAt: at(-90) };
    expect(lastCountUpdate(fresh)).toBe(NOW - DAY);
    expect(
      staleAccounts([fresh, old, older, never, bulk, added, addedLongAgo], NOW).map(
        (s) => s.account.id,
      ),
    ).toEqual(["never", "addedLongAgo", "older", "old"]);
  });
});

describe("homeSettingsSchema", () => {
  it("drops repeats and refuses unknown sections", () => {
    expect(
      homeSettingsSchema.parse({
        hiddenSections: ["DUE", "DUE"],
        hiddenTabs: ["GYMS", "GYMS"],
        hiddenTagIds: ["x", "x"],
      }),
    ).toEqual({ hiddenSections: ["DUE"], hiddenTabs: ["GYMS"], hiddenTagIds: ["x"] });
    expect(
      homeSettingsSchema.safeParse({ hiddenSections: ["NOPE"], hiddenTabs: [], hiddenTagIds: [] })
        .success,
    ).toBe(false);
  });
});
