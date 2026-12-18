import { describe, expect, it } from "vitest";
import {
  boardInputSchema,
  boardsWithNotes,
  hasFilter,
  matchesBoard,
  pinNeighbours,
  type Board,
} from "./working-on";

const board = (id: string, filter: Partial<Board> = {}): Board => ({
  id,
  name: id,
  tagIds: [],
  tabs: [],
  accountIds: [],
  highOnly: false,
  ...filter,
});

let made = 0;
const note = (
  fields: Partial<{
    id: string;
    accountId: string;
    tab: "GENERAL" | "BATTLE" | "TRADE";
    priority: "HIGH" | "NORMAL";
    done: boolean;
    tags: { id: string }[];
    pinBoardId: string | null;
    pinPosition: string | null;
  }> = {},
) => ({
  id: `n${++made}`,
  accountId: "a1",
  tab: "GENERAL" as const,
  priority: "NORMAL" as const,
  done: false,
  createdAt: new Date(2026, 0, made).toISOString(),
  dueAt: null,
  tags: [],
  pinBoardId: null,
  pinPosition: null,
  ...fields,
});

describe("hasFilter / matchesBoard", () => {
  it("a board with nothing picked has no filter and matches nothing", () => {
    expect(hasFilter(board("b"))).toBe(false);
    expect(matchesBoard(note(), board("b"))).toBe(false);
  });

  it("needs every part picked, any value of a part", () => {
    const b = board("b", { tagIds: ["t1", "t2"], tabs: ["BATTLE"], highOnly: true });
    expect(hasFilter(b)).toBe(true);
    const fits = note({ tab: "BATTLE", priority: "HIGH", tags: [{ id: "t2" }] });
    expect(matchesBoard(fits, b)).toBe(true);
    expect(matchesBoard({ ...fits, priority: "NORMAL" }, b)).toBe(false);
    expect(matchesBoard({ ...fits, tab: "TRADE" }, b)).toBe(false);
    expect(matchesBoard({ ...fits, tags: [{ id: "t3" }] }, b)).toBe(false);
    expect(matchesBoard({ ...fits, done: true }, b)).toBe(false);
  });

  it("filters by account", () => {
    const b = board("b", { accountIds: ["a2"] });
    expect(matchesBoard(note({ accountId: "a2" }), b)).toBe(true);
    expect(matchesBoard(note({ accountId: "a1" }), b)).toBe(false);
  });
});

describe("boardsWithNotes", () => {
  it("puts pinned notes on their board in order, and matches pinned nowhere after", () => {
    const boards = [board("b1"), board("b2", { tabs: ["BATTLE"] })];
    const second = note({ pinBoardId: "b1", pinPosition: "a2" });
    const first = note({ pinBoardId: "b1", pinPosition: "a1" });
    const onTwo = note({ pinBoardId: "b2", pinPosition: "a0", tab: "BATTLE" });
    const match = note({ tab: "BATTLE" });
    const other = note({ tab: "TRADE" });
    const result = boardsWithNotes(boards, [second, first, onTwo, match, other]);
    expect(result.map((b) => b.pinned.map((n) => n.id))).toEqual([
      [first.id, second.id],
      [onTwo.id],
    ]);
    expect(result.map((b) => b.matches.map((n) => n.id))).toEqual([[], [match.id]]);
  });

  it("leaves done notes out, and shows notes on a missing board on the first", () => {
    const boards = [board("b1"), board("b2")];
    const done = note({ pinBoardId: "b1", pinPosition: "a0", done: true });
    const lost = note({ pinBoardId: "gone", pinPosition: "a0" });
    const result = boardsWithNotes(boards, [done, lost]);
    expect(result[0]!.pinned.map((n) => n.id)).toEqual([lost.id]);
    expect(result[1]!.pinned).toEqual([]);
  });

  it("orders matches like every note list: High first, then newest", () => {
    const b = [board("b", { tabs: ["GENERAL"] })];
    const old = note();
    const newer = note();
    const high = note({ priority: "HIGH" });
    expect(boardsWithNotes(b, [old, newer, high])[0]!.matches.map((n) => n.id)).toEqual([
      high.id,
      newer.id,
      old.id,
    ]);
  });
});

describe("pinNeighbours", () => {
  const list = [
    { id: "p1", pinned: true },
    { id: "p2", pinned: true },
    { id: "m1", pinned: false },
    { id: "m2", pinned: false },
  ];
  it("is the pinned notes around the drop place", () => {
    expect(pinNeighbours(list, 0)).toEqual({ beforeId: null, afterId: "p1" });
    expect(pinNeighbours(list, 1)).toEqual({ beforeId: "p1", afterId: "p2" });
    expect(pinNeighbours(list, 2)).toEqual({ beforeId: "p2", afterId: null });
  });
  it("among the matches, goes after the last pinned note", () => {
    expect(pinNeighbours(list, 3)).toEqual({ beforeId: "p2", afterId: null });
    expect(pinNeighbours([{ id: "m1", pinned: false }], 1)).toEqual({
      beforeId: null,
      afterId: null,
    });
  });
});

describe("boardInputSchema", () => {
  it("cleans the name and drops repeats", () => {
    const parsed = boardInputSchema.parse({
      name: "  Raid   Day ",
      tagIds: ["t", "t"],
      tabs: ["BATTLE", "BATTLE"],
      accountIds: [],
      highOnly: false,
    });
    expect(parsed).toMatchObject({ name: "Raid Day", tagIds: ["t"], tabs: ["BATTLE"] });
  });
  it("refuses an empty or long name", () => {
    const base = { tagIds: [], tabs: [], accountIds: [], highOnly: false };
    expect(boardInputSchema.safeParse({ ...base, name: "  " }).success).toBe(false);
    expect(boardInputSchema.safeParse({ ...base, name: "x".repeat(31) }).success).toBe(false);
  });
});
