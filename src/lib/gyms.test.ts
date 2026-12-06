import { describe, expect, it } from "vitest";
import {
  formatCoordinates,
  formatTimeInGym,
  gymInputSchema,
  gymKey,
  NOT_COORDINATES_ERROR,
  parseGymLocation,
  SHORT_LINK_ERROR,
} from "./gyms";

const at = (latitude: number, longitude: number, name?: string) => ({
  ok: true,
  latitude,
  longitude,
  ...(name ? { name } : {}),
});

describe("parseGymLocation", () => {
  it("reads decimal coordinates in the usual shapes", () => {
    expect(parseGymLocation("43.6532, -79.3832")).toEqual(at(43.6532, -79.3832));
    expect(parseGymLocation("  43.6532,-79.3832 ")).toEqual(at(43.6532, -79.3832));
    expect(parseGymLocation("43.6532 -79.3832")).toEqual(at(43.6532, -79.3832));
    expect(parseGymLocation("(43.6532°, -79.3832°)")).toEqual(at(43.6532, -79.3832));
    expect(parseGymLocation("-33.8568, 151.2153")).toEqual(at(-33.8568, 151.2153));
    expect(parseGymLocation("43, -79")).toEqual(at(43, -79));
  });

  it("reads N, S, E and W, and degrees with minutes and seconds", () => {
    expect(parseGymLocation("43.6532° N, 79.3832° W")).toEqual(at(43.6532, -79.3832));
    expect(parseGymLocation("33.8568S 151.2153E")).toEqual(at(-33.8568, 151.2153));
    expect(parseGymLocation("79.3832 w, 43.6532 n")).toEqual(at(43.6532, -79.3832));
    // As Google Maps shows them: 43°39'11.5"N 79°22'59.5"W.
    expect(parseGymLocation(`43°39'11.5"N 79°22'59.5"W`)).toEqual(at(43.653194, -79.383194));
    expect(parseGymLocation(`43°39'N, 79°23'W`)).toEqual(at(43.65, -79.383333));
    // Two latitudes, or minutes past 59, aren't coordinates.
    for (const bad of ["43 N, 79 S", `43°61'N 79°W`]) {
      expect(parseGymLocation(bad).ok, bad).toBe(false);
    }
  });

  it("rounds to 6 decimals", () => {
    expect(parseGymLocation("43.123456789, -79.987654321")).toEqual(at(43.123457, -79.987654));
  });

  it("refuses coordinates out of range", () => {
    expect(parseGymLocation("91, 10")).toEqual({
      ok: false,
      error: "Latitude goes from -90 to 90",
    });
    expect(parseGymLocation("10, 181")).toEqual({
      ok: false,
      error: "Longitude goes from -180 to 180",
    });
  });

  it("answers quickly however much is pasted", () => {
    const started = performance.now();
    const spaces = " ".repeat(5000);
    expect(parseGymLocation(`43.6${spaces}-79.3${spaces}x`).ok).toBe(false);
    expect(parseGymLocation(`1${spaces}2${spaces}3`).ok).toBe(false);
    expect(parseGymLocation("1".repeat(100_000)).ok).toBe(false);
    expect(performance.now() - started).toBeLessThan(500);
    // Extra spaces inside real coordinates are fine.
    expect(parseGymLocation("43.6532 ,   -79.3832")).toEqual(at(43.6532, -79.3832));
  });

  it("refuses anything else", () => {
    expect(parseGymLocation("")).toEqual({ ok: false, error: NOT_COORDINATES_ERROR });
    expect(parseGymLocation("Union Station")).toEqual({ ok: false, error: NOT_COORDINATES_ERROR });
    expect(parseGymLocation("https://example.com/@43.6,-79.3")).toEqual({
      ok: false,
      error: NOT_COORDINATES_ERROR,
    });
  });

  it("takes the place's pin from a place link, with its name", () => {
    const link =
      "https://www.google.com/maps/place/CN+Tower/@43.6425662,-79.3892455,17z/data=" +
      "!3m1!4b1!4m6!3m5!1s0x882b34d68bf33a9b:0x15edd8c4de1c7581!8m2!3d43.6425662!4d-79.3870568";
    expect(parseGymLocation(link)).toEqual(at(43.642566, -79.387057, "CN Tower"));
  });

  it("decodes place names", () => {
    const link =
      "https://www.google.com/maps/place/Caf%C3%A9+%26+Fountain/@43.1,-79.1,17z/data=!3d43.2!4d-79.2";
    expect(parseGymLocation(link)).toEqual(at(43.2, -79.2, "Café & Fountain"));
  });

  it("uses the map's centre when there's no pin", () => {
    expect(parseGymLocation("https://www.google.com/maps/@43.6532,-79.3832,15z")).toEqual(
      at(43.6532, -79.3832),
    );
  });

  it("reads query links", () => {
    expect(parseGymLocation("https://www.google.com/maps?q=43.6532,-79.3832")).toEqual(
      at(43.6532, -79.3832),
    );
    expect(
      parseGymLocation("https://www.google.com/maps/search/?api=1&query=43.6532%2C-79.3832"),
    ).toEqual(at(43.6532, -79.3832));
    expect(parseGymLocation("https://maps.google.com/?ll=43.6532,-79.3832")).toEqual(
      at(43.6532, -79.3832),
    );
    expect(parseGymLocation("google.com/maps/search/43.6532,+-79.3832")).toEqual(
      at(43.6532, -79.3832),
    );
  });

  it("explains that short links can't be read", () => {
    expect(parseGymLocation("https://maps.app.goo.gl/AbCdEf123")).toEqual({
      ok: false,
      error: SHORT_LINK_ERROR,
    });
    expect(parseGymLocation("https://goo.gl/maps/AbCdEf123")).toEqual({
      ok: false,
      error: SHORT_LINK_ERROR,
    });
  });

  it("says when a Maps link has no coordinates", () => {
    const result = parseGymLocation("https://www.google.com/maps/place/CN+Tower");
    expect(result.ok).toBe(false);
  });
});

describe("formatCoordinates and gymKey", () => {
  it("shows up to 6 decimals without trailing zeros", () => {
    expect(formatCoordinates(43.6532, -79.3832)).toBe("43.6532, -79.3832");
    expect(formatCoordinates(43, -79.1234567)).toBe("43, -79.123457");
  });

  it("keys the same place the same way", () => {
    expect(gymKey(43.6532, -79.3832)).toBe("43.653200,-79.383200");
    expect(gymKey(43.65320001, -79.3832)).toBe(gymKey(43.6532, -79.3832));
    expect(gymKey(-0, 0)).toBe(gymKey(0, 0));
  });
});

describe("formatTimeInGym", () => {
  const added = new Date("2026-12-01T10:00:00Z");

  it("counts days, hours and minutes", () => {
    const now = new Date("2026-12-03T15:13:59Z");
    expect(formatTimeInGym(added, now)).toEqual({
      short: "2:05:13",
      long: "2 days, 5 hours, 13 minutes",
    });
  });

  it("uses the singular for one", () => {
    expect(formatTimeInGym(added, new Date("2026-12-02T11:01:00Z")).long).toBe(
      "1 day, 1 hour, 1 minute",
    );
  });

  it("counts a time ahead as none", () => {
    expect(formatTimeInGym(added, new Date("2026-11-30T10:00:00Z")).short).toBe("0:00:00");
  });
});

describe("gymInputSchema", () => {
  const ok = { latitude: 43.6532, longitude: -79.3832, addedAt: "2026-12-01T10:00:00.000Z" };

  it("accepts a gym and defaults the name", () => {
    expect(gymInputSchema.parse(ok)).toEqual({ ...ok, name: "", addedAt: new Date(ok.addedAt) });
    expect(gymInputSchema.parse({ ...ok, name: null }).name).toBe("");
    expect(gymInputSchema.parse({ ...ok, name: "  CN Tower " }).name).toBe("CN Tower");
  });

  it("refuses a time in the future, a long name and bad coordinates", () => {
    const future = new Date(Date.now() + 60 * 60_000).toISOString();
    expect(gymInputSchema.safeParse({ ...ok, addedAt: future }).success).toBe(false);
    expect(gymInputSchema.safeParse({ ...ok, name: "x".repeat(51) }).success).toBe(false);
    expect(gymInputSchema.safeParse({ ...ok, latitude: 95 }).success).toBe(false);
    expect(gymInputSchema.safeParse({ ...ok, addedAt: "yesterday" }).success).toBe(false);
  });
});
