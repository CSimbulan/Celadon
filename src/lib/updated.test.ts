import { describe, expect, it } from "vitest";
import { describeUpdated, timeAgo } from "./updated";

const now = new Date("2026-12-04T12:00:00Z");
const before = (ms: number) => new Date(now.getTime() - ms);
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

describe("timeAgo", () => {
  it("says just now under a minute, and for a time ahead of now", () => {
    expect(timeAgo(before(30_000), now)).toBe("just now");
    expect(timeAgo(new Date(now.getTime() + 5 * MIN), now)).toBe("just now");
  });

  it("counts minutes, hours, days, months and years", () => {
    expect(timeAgo(before(MIN), now)).toBe("1 minute ago");
    expect(timeAgo(before(45 * MIN), now)).toBe("45 minutes ago");
    expect(timeAgo(before(3 * HOUR), now)).toBe("3 hours ago");
    expect(timeAgo(before(DAY), now)).toBe("yesterday");
    expect(timeAgo(before(3 * DAY), now)).toBe("3 days ago");
    expect(timeAgo(before(65 * DAY), now)).toBe("2 months ago");
    expect(timeAgo(before(400 * DAY), now)).toBe("last year");
    expect(timeAgo(before(800 * DAY), now)).toBe("2 years ago");
  });
});

describe("describeUpdated", () => {
  it("says when a count has never changed", () => {
    expect(describeUpdated(null, now)).toBe("Not updated yet");
    expect(describeUpdated(undefined, now)).toBe("Not updated yet");
    expect(describeUpdated("not a date", now)).toBe("Not updated yet");
  });

  it("gives how long ago, then the date and time", () => {
    const text = describeUpdated(before(3 * DAY).toISOString(), now);
    expect(text).toMatch(/^Updated 3 days ago \(Dec 1, 2026, \d{1,2}:\d{2}\s?[AP]M\)$/);
  });
});
