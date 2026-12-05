import { describe, expect, it } from "vitest";
import { formatDueDate } from "./format-date";

describe("formatDueDate", () => {
  const now = new Date(2026, 5, 1);

  it("shows the month, day and hour this year", () => {
    expect(formatDueDate(new Date(2026, 7, 8, 19), now, "en-US")).toBe("Aug 8 7:00 PM");
    expect(formatDueDate(new Date(2026, 7, 8, 0), now, "en-US")).toBe("Aug 8 12:00 AM");
    expect(formatDueDate(new Date(2026, 7, 8, 12), now, "en-US")).toBe("Aug 8 12:00 PM");
  });

  it("adds the year in another year", () => {
    expect(formatDueDate(new Date(2027, 0, 2, 9), now, "en-US")).toBe("Jan 2, 2027 9:00 AM");
  });
});
