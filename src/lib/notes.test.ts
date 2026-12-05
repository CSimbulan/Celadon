import { describe, expect, it } from "vitest";
import { hslToHex } from "./color";
import { contrastRatio } from "./contrast";
import {
  compareNotes,
  DEFAULT_NOTE_TAGS,
  dueAtSchema,
  dueFromParts,
  dueParts,
  hexColorSchema,
  NOTE_MAX,
  noteTagNameSchema,
  noteTextSchema,
  tagTextColor,
} from "./notes";

describe("tag colors", () => {
  it.each(DEFAULT_NOTE_TAGS)("$name's chip keeps its text at 4.5:1 or more", ({ color }) => {
    expect(contrastRatio(color, tagTextColor(color))).toBeGreaterThanOrEqual(4.5);
  });

  it("finds a readable text color for any picked color", () => {
    for (let h = 0; h < 360; h += 15) {
      for (let s = 0; s <= 100; s += 25) {
        for (let l = 0; l <= 100; l += 5) {
          const color = hslToHex({ h, s, l });
          expect(contrastRatio(color, tagTextColor(color)), color).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });

  it("accepts #rrggbb colors only, lowercased", () => {
    expect(hexColorSchema.parse(" #AABBCC ")).toBe("#aabbcc");
    expect(hexColorSchema.safeParse("#abc").success).toBe(false);
    expect(hexColorSchema.safeParse("red").success).toBe(false);
  });

  it("trims tag names and limits their length", () => {
    expect(noteTagNameSchema.parse("  Raid  ")).toBe("Raid");
    expect(noteTagNameSchema.safeParse("   ").success).toBe(false);
    expect(noteTagNameSchema.safeParse("x".repeat(31)).success).toBe(false);
  });
});

describe("note text", () => {
  it("allows up to 500 characters, after trimming", () => {
    expect(NOTE_MAX).toBe(500);
    expect(noteTextSchema.safeParse("x".repeat(500)).success).toBe(true);
    expect(noteTextSchema.safeParse(` ${"x".repeat(500)} `).success).toBe(true);
    expect(noteTextSchema.safeParse("x".repeat(501)).success).toBe(false);
  });
});

describe("due dates", () => {
  it("round-trips a local date and hour", () => {
    const iso = dueFromParts({ date: "2026-08-08", hour: 19 });
    expect(dueParts(iso)).toEqual({ date: "2026-08-08", hour: 19 });
    expect(dueParts(dueFromParts({ date: "2027-01-01", hour: 0 }))).toEqual({
      date: "2027-01-01",
      hour: 0,
    });
  });

  it("accepts ISO times in a sensible range", () => {
    expect(dueAtSchema.parse("2026-08-08T23:00:00.000Z")).toEqual(
      new Date("2026-08-08T23:00:00.000Z"),
    );
    expect(dueAtSchema.safeParse("tomorrow").success).toBe(false);
    expect(dueAtSchema.safeParse("1990-01-01T00:00:00.000Z").success).toBe(false);
  });
});

describe("compareNotes", () => {
  const note = (over: Partial<Parameters<typeof compareNotes>[0]> & { id: string }) => ({
    priority: "NORMAL" as const,
    done: false,
    createdAt: "2026-01-01T00:00:00Z",
    dueAt: null,
    ...over,
  });

  it("puts open before done, High first, soonest due first, then newest", () => {
    const notes = [
      note({ id: "done", done: true, priority: "HIGH", dueAt: "2026-01-02T00:00:00Z" }),
      note({ id: "plain-old", createdAt: "2026-01-01T00:00:00Z" }),
      note({ id: "plain-new", createdAt: "2026-02-01T00:00:00Z" }),
      note({ id: "due-later", dueAt: "2026-03-01T00:00:00Z" }),
      note({ id: "due-soon", dueAt: "2026-01-15T00:00:00Z" }),
      note({ id: "high", priority: "HIGH" }),
      note({ id: "high-due", priority: "HIGH", dueAt: "2026-06-01T00:00:00Z" }),
    ];
    expect(notes.sort(compareNotes).map((n) => n.id)).toEqual([
      "high-due",
      "high",
      "due-soon",
      "due-later",
      "plain-new",
      "plain-old",
      "done",
    ]);
  });
});
