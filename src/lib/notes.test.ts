import { describe, expect, it } from "vitest";
import { contrastRatio } from "./contrast";
import { NOTE_CATEGORIES, NOTE_CATEGORY_INFO } from "./notes";

describe("note categories", () => {
  it.each(NOTE_CATEGORIES)("%s's chip keeps its text at 4.5:1 or more", (category) => {
    const { background, text } = NOTE_CATEGORY_INFO[category];
    expect(contrastRatio(background, text)).toBeGreaterThanOrEqual(4.5);
  });
});
