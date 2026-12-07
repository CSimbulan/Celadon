import { describe, expect, it } from "vitest";
import {
  columnCountSchema,
  COLUMN_SORTS,
  inPageOrder,
  mergePageOrder,
  nextState,
  slotsOf,
  sortColumns,
  startColumnSort,
  stillNeeded,
  trimSlots,
} from "./wishlist";

describe("wishlist", () => {
  it("cycles Needs → Has → Replace → Not Needed → Needs", () => {
    expect(nextState("NEED")).toBe("HAS");
    expect(nextState("HAS")).toBe("REPLACE");
    expect(nextState("REPLACE")).toBe("SKIP");
    expect(nextState("SKIP")).toBe("NEED");
  });

  it("fills unsaved boxes with Needs and cuts saved ones past the count", () => {
    expect(slotsOf(undefined, 3)).toEqual(["NEED", "NEED", "NEED"]);
    expect(slotsOf(["HAS"], 2)).toEqual(["HAS", "NEED"]);
    expect(slotsOf(["HAS", "REPLACE", "SKIP"], 2)).toEqual(["HAS", "REPLACE"]);
  });

  it("counts Needs and Replace as still needed", () => {
    expect(stillNeeded(["NEED", "HAS", "REPLACE", "SKIP"])).toBe(2);
  });

  it("drops trailing Needs before saving", () => {
    expect(trimSlots(["NEED", "HAS", "NEED", "NEED"])).toEqual(["NEED", "HAS"]);
    expect(trimSlots(["NEED", "NEED"])).toEqual([]);
  });

  it("keeps counts between 1 and 10", () => {
    expect(columnCountSchema.safeParse(0).success).toBe(false);
    expect(columnCountSchema.safeParse(10).success).toBe(true);
    expect(columnCountSchema.safeParse(11).success).toBe(false);
    expect(columnCountSchema.safeParse(1.5).success).toBe(false);
  });
});

describe("wishlist column order", () => {
  type C = { id: string; dex: number | null; name: string; needed: number; count: number };
  const col = (id: string, dex: number | null, name: string, needed = 0, count = 1): C => ({
    id,
    dex,
    name,
    needed,
    count,
  });
  const columns = [
    col("a", 888, "Zacian", 2, 1),
    col("b", 150, "Mewtwo", 0, 3),
    col("c", null, "Missing", 2, 2),
    col("d", 25, "Pikachu", 5, 1),
  ];
  const of = {
    dex: (c: C) => c.dex,
    name: (c: C) => c.name,
    needed: (c: C) => c.needed,
    count: (c: C) => c.count,
  };
  const ids = (list: C[]) => list.map((c) => c.id).join("");

  it("sorts by each key both ways, keeping Your Order for ties", () => {
    expect(ids(sortColumns(columns, "own", of))).toBe("abcd");
    expect(ids(sortColumns(columns, "dex:asc", of))).toBe("dbac");
    expect(ids(sortColumns(columns, "dex:desc", of))).toBe("cabd");
    expect(ids(sortColumns(columns, "name:asc", of))).toBe("bcda");
    expect(ids(sortColumns(columns, "needed:desc", of))).toBe("dacb");
    expect(ids(sortColumns(columns, "count:asc", of))).toBe("adcb");
  });

  it("starts counts most first and the rest lowest first", () => {
    expect(startColumnSort("needed")).toBe("needed:desc");
    expect(startColumnSort("count")).toBe("count:desc");
    expect(startColumnSort("name")).toBe("name:asc");
    expect(startColumnSort("own")).toBe("own");
    expect(COLUMN_SORTS).toContain("dex:desc");
  });

  it("puts a page's columns in its order, the unplaced ones after in the main order", () => {
    expect(ids(inPageOrder(columns, ["d", "b"]))).toBe("dbac");
    expect(ids(inPageOrder(columns, ["x", "c"]))).toBe("cabd");
    expect(ids(inPageOrder(columns, []))).toBe("abcd");
  });

  it("keeps a page's placed columns after the ones dragged, dropping deleted ones", () => {
    const existing = new Set(["a", "b", "c", "d"]);
    expect(mergePageOrder(["c", "a"], ["a", "d", "gone", "c", "b"], existing)).toEqual([
      "c",
      "a",
      "d",
      "b",
    ]);
  });
});
