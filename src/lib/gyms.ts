// Gyms: where each account has a Pokémon right now. A gym is its coordinates (decimal degrees),
// an optional name and when the Pokémon went in. The same coordinates can't be on one account twice
// (gymKey). Shared by the dialog (parsing what's pasted) and the server (validation).

import { z } from "zod";

/** Pokémon GO lets a trainer have at most 20 Pokémon in gyms at once. */
export const GYMS_MAX = 20;
export const GYM_NAME_MAX = 50;
/** How far ahead of the server's clock a "date added" may be (the browser's clock may run fast). */
const FUTURE_SLACK_MS = 5 * 60_000;

/** Coordinates are kept to 6 decimals (about 10 cm), plenty for a gym. */
const round6 = (n: number) => Math.round(n * 1e6) / 1e6 || 0;

const latitudeSchema = z
  .number({ error: "Enter a latitude" })
  .min(-90, "Latitude goes from -90 to 90")
  .max(90, "Latitude goes from -90 to 90")
  .transform(round6);
const longitudeSchema = z
  .number({ error: "Enter a longitude" })
  .min(-180, "Longitude goes from -180 to 180")
  .max(180, "Longitude goes from -180 to 180")
  .transform(round6);

export const gymNameSchema = z
  .string()
  .trim()
  .max(GYM_NAME_MAX, `Use at most ${GYM_NAME_MAX} characters`);

/** When the Pokémon went in, as sent by the browser (an ISO time); not in the future. */
export const gymAddedAtSchema = z.iso
  .datetime({ offset: true, error: "Pick a date and a time" })
  .transform((s) => new Date(s))
  .refine((d) => d.getUTCFullYear() >= 2016, "Pick a date from 2016 on")
  .refine(
    (d) => d.getTime() <= Date.now() + FUTURE_SLACK_MS,
    "Pick a time that isn't in the future",
  );

export const gymInputSchema = z.object({
  latitude: latitudeSchema,
  longitude: longitudeSchema,
  name: gymNameSchema.nullish().transform((v) => v ?? ""),
  addedAt: gymAddedAtSchema,
});
export type GymInput = z.input<typeof gymInputSchema>;

/** One account can't have the same coordinates twice: this is what's compared. */
export const gymKey = (latitude: number, longitude: number) =>
  `${round6(latitude).toFixed(6)},${round6(longitude).toFixed(6)}`;

/** "43.6532, -79.3832": what's shown and what the copy button copies. */
export function formatCoordinates(latitude: number, longitude: number): string {
  const trim = (n: number) => String(Number(round6(n).toFixed(6)));
  return `${trim(latitude)}, ${trim(longitude)}`;
}

export type ParsedLocation =
  { ok: true; latitude: number; longitude: number; name?: string } | { ok: false; error: string };

export const SHORT_LINK_ERROR =
  "Short links don't include the coordinates. Open the link and copy the full address from the " +
  "browser, or copy the coordinates.";
export const NOT_COORDINATES_ERROR =
  "Enter coordinates like 43.6532, -79.3832 or a Google Maps link.";
const NO_COORDINATES_IN_LINK =
  "That link has no coordinates in it. Use a full Google Maps link or the coordinates.";

const NUM = String.raw`[-+]?\d{1,3}(?:\.\d+)?`;
/** Minutes or seconds of a degree. */
const SIXTIETHS = String.raw`\d{1,2}(?:\.\d+)?`;
/**
 * One coordinate: degrees, optionally with minutes and seconds (43°39'11.5"), then optionally N, S,
 * E or W.
 */
const PART = String.raw`(${NUM})\s*°?\s*(?:(${SIXTIETHS})\s*['′]\s*(?:(${SIXTIETHS})\s*(?:["″]|'')\s*)?)?([NSEW])?`;
const PAIR = new RegExp(String.raw`^\(?\s*${PART}\s*(?:,\s*|\s+)${PART}\s*\)?$`, "i");

/** Longer than any real coordinates; checking it first keeps PAIR quick on pasted junk. */
const PAIR_MAX = 60;
/** Longer than any Google Maps link; anything longer is refused before it's parsed. */
export const GYM_LOCATION_MAX = 2000;

type Part = { value: number; letter: string };

/** One coordinate's groups from PAIR as a number of degrees and its N/S/E/W letter (or ""). */
function part(degrees: string, minutes?: string, seconds?: string, letter?: string): Part | null {
  const m = Number(minutes ?? 0);
  const sec = Number(seconds ?? 0);
  if (m >= 60 || sec >= 60) return null;
  const size = Math.abs(Number(degrees)) + m / 60 + sec / 3600;
  const L = (letter ?? "").toUpperCase();
  const negative = L === "S" || L === "W" || (!L && degrees.startsWith("-"));
  return { value: negative ? -size : size, letter: L };
}

/**
 * Coordinates as typed or copied: "43.6532, -79.3832" (a comma, spaces or both between; "°"
 * allowed), "43.6532° N, 79.3832° W" or Google Maps' 43°39'11.5"N 79°22'59.5"W. Else null.
 */
function parsePair(text: string): { latitude: number; longitude: number } | null {
  const pair = text.trim().replace(/\s+/g, " ");
  if (pair.length > PAIR_MAX) return null;
  const m = PAIR.exec(pair);
  if (!m) return null;
  let a = part(m[1], m[2], m[3], m[4]);
  let b = part(m[5], m[6], m[7], m[8]);
  if (!a || !b) return null;
  // Longitude written first ("79.38 W, 43.65 N"): swap them.
  if ("EW".includes(a.letter || "-") && "NS".includes(b.letter || "-")) [a, b] = [b, a];
  if ("EW".includes(a.letter || "-") || "NS".includes(b.letter || "-")) return null;
  return { latitude: a.value, longitude: b.value };
}

function inRange(p: { latitude: number; longitude: number }): string | null {
  if (Math.abs(p.latitude) > 90) return "Latitude goes from -90 to 90";
  if (Math.abs(p.longitude) > 180) return "Longitude goes from -180 to 180";
  return null;
}

const isShortLink = (url: URL) =>
  url.hostname === "maps.app.goo.gl" ||
  (url.hostname === "goo.gl" && url.pathname.startsWith("/maps"));

const decode = (s: string) => {
  try {
    return decodeURIComponent(s.replace(/\+/g, " "));
  } catch {
    return s;
  }
};

/** The coordinates in a full Google Maps link, and the place's name when the link has one. */
function parseMapsLink(url: URL): ParsedLocation {
  if (isShortLink(url)) return { ok: false, error: SHORT_LINK_ERROR };
  const whole = decode(url.href);
  const segments = url.pathname.split("/").map(decode);
  const placeAt = segments.indexOf("place");
  const placeSegment = placeAt >= 0 ? segments[placeAt + 1] : undefined;
  const searchAt = segments.indexOf("search");
  const searchSegment = searchAt >= 0 ? segments[searchAt + 1] : undefined;

  // The place's pin (!3d…!4d…) beats everything; then a query; then the map's centre (@…).
  const pin = new RegExp(String.raw`!3d(${NUM})!4d(${NUM})`).exec(whole);
  let found: { latitude: number; longitude: number } | null = pin
    ? { latitude: Number(pin[1]), longitude: Number(pin[2]) }
    : null;
  for (const param of ["q", "query", "ll", "destination", "center"]) {
    if (found) break;
    const value = url.searchParams.get(param);
    if (value) found = parsePair(value);
  }
  if (!found && placeSegment) found = parsePair(placeSegment);
  if (!found && searchSegment) found = parsePair(searchSegment);
  if (!found) {
    const at = new RegExp(String.raw`@(${NUM}),(${NUM})`).exec(whole);
    if (at) found = { latitude: Number(at[1]), longitude: Number(at[2]) };
  }
  if (!found) return { ok: false, error: NO_COORDINATES_IN_LINK };
  const rangeError = inRange(found);
  if (rangeError) return { ok: false, error: rangeError };

  const name =
    placeSegment && !parsePair(placeSegment) && !placeSegment.startsWith("@")
      ? placeSegment.trim().slice(0, GYM_NAME_MAX)
      : undefined;
  return {
    ok: true,
    latitude: round6(found.latitude),
    longitude: round6(found.longitude),
    ...(name ? { name } : {}),
  };
}

/** What was typed or pasted in the dialog: decimal coordinates or a full Google Maps link. */
export function parseGymLocation(text: string): ParsedLocation {
  const trimmed = text.trim();
  if (!trimmed || trimmed.length > GYM_LOCATION_MAX)
    return { ok: false, error: NOT_COORDINATES_ERROR };
  const pair = parsePair(trimmed);
  if (pair) {
    const rangeError = inRange(pair);
    if (rangeError) return { ok: false, error: rangeError };
    return { ok: true, latitude: round6(pair.latitude), longitude: round6(pair.longitude) };
  }
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    return { ok: false, error: NOT_COORDINATES_ERROR };
  }
  if (!/(^|\.)(google\.[a-z.]+|goo\.gl)$/i.test(url.hostname)) {
    return { ok: false, error: NOT_COORDINATES_ERROR };
  }
  return parseMapsLink(url);
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/**
 * How long a Pokémon has been in a gym: `short` is days:hours:minutes ("2:05:13"), `long` the
 * tooltip ("2 days, 5 hours, 13 minutes"). A time ahead of `now` counts as no time.
 */
export function formatTimeInGym(addedAt: Date, now: Date): { short: string; long: string } {
  const ms = Math.max(0, now.getTime() - addedAt.getTime());
  const days = Math.floor(ms / DAY);
  const hours = Math.floor((ms % DAY) / HOUR);
  const minutes = Math.floor((ms % HOUR) / MINUTE);
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    short: `${days}:${pad(hours)}:${pad(minutes)}`,
    long: `${plural(days, "day")}, ${plural(hours, "hour")}, ${plural(minutes, "minute")}`,
  };
}
