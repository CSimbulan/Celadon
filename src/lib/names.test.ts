import { describe, expect, it } from "vitest";
import { accountPatchSchema, accountNameKey } from "./accounts";
import { newGroupSchema } from "./groups";
import { cleanName, nameKey } from "./names";
import { noteTagNameSchema } from "./notes";

describe("names", () => {
  it("are trimmed with every run of spaces made one", () => {
    expect(cleanName("  Raid \t  Team ")).toBe("Raid Team");
    expect(nameKey("RAID   team")).toBe(nameKey("Raid Team"));
    expect(accountNameKey(" Ash  Ketchum")).toBe("ash ketchum");
  });

  it("are stored that way for accounts, groups and tags", () => {
    expect(accountPatchSchema.parse({ name: "Ash   K" }).name).toBe("Ash K");
    expect(newGroupSchema.parse({ name: " Raid   Team " }).name).toBe("Raid Team");
    expect(noteTagNameSchema.parse("Trade   to Main")).toBe("Trade to Main");
    // Only spaces is still blank.
    expect(accountPatchSchema.safeParse({ name: "   " }).success).toBe(false);
  });
});
