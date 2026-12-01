import { describe, expect, it } from "vitest";
import { hasLetter, missingCount, sortLetters, UNOWN_LETTERS, unownLetterSchema } from "./unown";

const empty = { normal: [], shiny: [], lucky: [], xxl: [], xxs: [] };

describe("Unown", () => {
  it("has 28 letters, A to Z then ! and ?", () => {
    expect(UNOWN_LETTERS).toHaveLength(28);
    expect(UNOWN_LETTERS.slice(-3)).toEqual(["Z", "!", "?"]);
  });

  it("sorts letters in their own order without repeats", () => {
    expect(sortLetters(["?", "B", "!", "A", "B", "nope"])).toEqual(["A", "B", "!", "?"]);
  });

  it("counts a letter in Any if any kind has it, and keeps kinds apart", () => {
    const marks = { ...empty, shiny: ["A"], xxs: ["B", "?"] };
    expect(hasLetter(marks, "any", "A")).toBe(true);
    expect(hasLetter(marks, "normal", "A")).toBe(false);
    expect(missingCount(marks, "any")).toBe(25);
    expect(missingCount(marks, "shiny")).toBe(27);
    expect(missingCount(marks, "lucky")).toBe(28);
  });

  it("accepts only letters", () => {
    expect(unownLetterSchema.safeParse("!").success).toBe(true);
    expect(unownLetterSchema.safeParse("a").success).toBe(false);
    expect(unownLetterSchema.safeParse("AA").success).toBe(false);
  });
});
