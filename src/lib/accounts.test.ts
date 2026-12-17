import { describe, expect, it } from "vitest";
import {
  accountPatchSchema,
  BULK_MAX,
  bulkAccountsSchema,
  bulkNames,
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
    expect(fieldError("coins", 5_000)).toBeNull();
    expect(fieldError("coins", -5)).toBe("Coins can't be negative");
    expect(fieldError("coins", 2.5)).toBe("Coins must be a whole number");
    expect(fieldError("coins", 100_000)).toMatch(/at most 99,999/);
    expect(fieldError("rareCandy", 1_200)).toBeNull();
    expect(fieldError("rareCandy", -1)).toBe("Rare Candy can't be negative");
    expect(fieldError("rareCandyXl", 2.5)).toBe("Rare Candy XL must be a whole number");
    expect(fieldError("rareCandyXl", 100_000)).toMatch(/at most 99,999/);
    expect(fieldError("referralCode", "AB-12")).toBe("A referral code is letters and numbers");
    expect(fieldError("name", " ")).toBe("Enter a name");
    expect(fieldError("name", "A".repeat(15))).toBeNull();
    expect(fieldError("name", "A".repeat(16))).toBe("Use at most 15 characters");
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

describe("bulk account names", () => {
  const names = (input: object) => {
    const parsed = bulkAccountsSchema.parse(input);
    return bulkNames(parsed);
  };
  const problem = (input: object) => {
    const result = bulkAccountsSchema.safeParse(input);
    return result.success ? null : result.error.issues[0]?.message;
  };

  it("pad each number to the digits, up to and including the last", () => {
    const made = names({ prefix: " aaa ", last: 50, digits: 4, startAt: 0 });
    expect(made).toHaveLength(51);
    expect(made[0]).toBe("aaa0000");
    expect(made.at(-1)).toBe("aaa0050");
    expect(names({ prefix: "x", last: 3, digits: 1, startAt: 1 })).toEqual(["x1", "x2", "x3"]);
  });

  it("refuse a last number that doesn't fit the digits", () => {
    expect(problem({ prefix: "a", last: 150, digits: 2, startAt: 0 })).toBe(
      "150 needs at least 3 digits",
    );
    expect(problem({ prefix: "a", last: 99, digits: 2, startAt: 0 })).toBeNull();
  });

  it("refuse too many, too few, a blank prefix or names that are too long", () => {
    expect(problem({ prefix: "a", last: BULK_MAX, digits: 4, startAt: 0 })).toBe(
      `Create at most ${BULK_MAX} accounts at once`,
    );
    expect(problem({ prefix: "a", last: BULK_MAX, digits: 4, startAt: 1 })).toBeNull();
    expect(problem({ prefix: "a", last: 0, digits: 2, startAt: 1 })).toBe(
      "The last number must be at least 1",
    );
    expect(problem({ prefix: "  ", last: 5, digits: 2, startAt: 0 })).toBe("Enter a name prefix");
    expect(problem({ prefix: "a".repeat(12), last: 5, digits: 4, startAt: 0 })).toBe(
      "With 4 digits the prefix can be at most 11 characters",
    );
    expect(problem({ prefix: "a", last: 5, digits: 7, startAt: 0 })).toBe("Digits must be 1 to 6");
  });
});
