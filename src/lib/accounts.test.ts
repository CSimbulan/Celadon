import { describe, expect, it } from "vitest";
import {
  accountPatchSchema,
  fieldError,
  formatFriendCode,
  newAccountSchema,
  normalizeFriendCode,
} from "./accounts";
import { compareNotes } from "./notes";

describe("friend codes", () => {
  it("are stored as 12 digits and shown in groups of four", () => {
    expect(normalizeFriendCode("1234 5678-9012")).toBe("123456789012");
    expect(formatFriendCode("123456789012")).toBe("1234 5678 9012");
    expect(formatFriendCode("")).toBe("");
  });

  it("must be 12 digits or empty", () => {
    expect(fieldError("friendCode", "1234 5678 9012")).toBeNull();
    expect(fieldError("friendCode", "")).toBeNull();
    expect(fieldError("friendCode", "1234")).toBe("A friend code is 12 digits");
    expect(fieldError("friendCode", "1234 5678 901x")).toBe("A friend code is 12 digits");
  });
});

describe("account fields", () => {
  it("trim names and uppercase referral codes", () => {
    expect(accountPatchSchema.parse({ name: "  Ash  ", referralCode: " ab12cd " })).toEqual({
      name: "Ash",
      referralCode: "AB12CD",
    });
  });

  it("check levels and counts", () => {
    expect(fieldError("level", 50)).toBeNull();
    expect(fieldError("level", 0)).toBe("Level must be 1 to 80");
    expect(fieldError("level", 81)).toBe("Level must be 1 to 80");
    expect(fieldError("level", 40.5)).toBe("Level must be a whole number");
    expect(fieldError("raidPasses", -1)).toBe("Raid passes can't be negative");
    expect(fieldError("maxParticles", 100_000)).toMatch(/at most 99,999/);
    expect(fieldError("referralCode", "AB-12")).toBe("A referral code is letters and numbers");
    expect(fieldError("name", " ")).toBe("Enter a name");
  });

  it("need a name only when creating", () => {
    expect(accountPatchSchema.safeParse({ level: 3 }).success).toBe(true);
    expect(newAccountSchema.safeParse({ level: 3 }).success).toBe(false);
    expect(newAccountSchema.safeParse({ name: "Misty" }).success).toBe(true);
  });
});

describe("compareNotes", () => {
  it("puts open before done, High before Normal, then newest first", () => {
    const notes = [
      { id: "done", priority: "HIGH", done: true, createdAt: "2026-11-30T05:00:00Z" },
      { id: "old", priority: "NORMAL", done: false, createdAt: "2026-11-01T00:00:00Z" },
      { id: "high", priority: "HIGH", done: false, createdAt: "2026-10-01T00:00:00Z" },
      { id: "new", priority: "NORMAL", done: false, createdAt: "2026-11-29T00:00:00Z" },
    ] as const;
    expect([...notes].sort(compareNotes).map((n) => n.id)).toEqual(["high", "new", "old", "done"]);
  });
});
