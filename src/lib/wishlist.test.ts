import { describe, expect, it } from "vitest";
import { columnCountSchema, nextState, slotsOf, stillNeeded, trimSlots } from "./wishlist";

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
