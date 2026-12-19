// Draws the Legacy 50 medal pictures (public/medals/legacy-50-41.png … -50.png), shown by
// LegacyMedal in src/client/components/MedalBadges.tsx. There's no game file for this medal, so
// it's redrawn from measurements of the owner's screenshots of 44 and 50 (December 2026): a gold
// medal with fine rings and sparkles, a teal band (red for 50) around a white centre with the
// level in the band's colour, and "2025" curved along the bottom of the band (not on 50, as in
// the game). Rendered with Playwright's Chromium so the digits can be centred by their ink.
//   npm run images:legacy-50
// The PNGs are committed; re-run only to change the drawing.

import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "@playwright/test";

/** Pixels square: sharp in a 40px cell on a 3x screen, still small. */
const SIZE = 160;
const outDir = resolve("public/medals");

type Ink = { left: number; right: number; ascent: number; descent: number; advance: number };
type Measure = (text: string, font: string) => Ink;

const NUMBER_FONT = (red: boolean) => `${red ? 600 : 500} ${red ? 72 : 68}px Arial`;
const YEAR_FONT = "700 14px Arial";

/** The medal for `level`, in a 220-unit box: medal radius 100 around (110, 110). */
function svg(level: number, measure: Measure): string {
  const red = level === 50;
  const band = red ? ["#ec5755", "#e2302f", "#c81f22"] : ["#6affcb", "#38e6c2", "#3cc3b1"];
  const centerEdge = red ? "#ffd9cf" : "#bff9e6";
  const centerMid = red ? "#fff5ee" : "#f6fffd";
  const digit = red ? "#c4232b" : "#58c4b2";

  // A soft glow with a small four-pointed sparkle in it, on the gold rim.
  const sparkle = (angle: number, r: number, size: number) => {
    const x = 110 + r * Math.cos((angle * Math.PI) / 180);
    const y = 110 + r * Math.sin((angle * Math.PI) / 180);
    const k = size * 0.14;
    const s = size * 0.75;
    return (
      `<circle cx="${x}" cy="${y}" r="${s * 1.3}" fill="#fffde0" opacity="0.85" filter="url(#soft)"/>` +
      `<path d="M${x} ${y - s} Q${x + k} ${y - k} ${x + s} ${y} Q${x + k} ${y + k} ${x} ${y + s} ` +
      `Q${x - k} ${y + k} ${x - s} ${y} Q${x - k} ${y - k} ${x} ${y - s}Z" fill="#ffffff"/>`
    );
  };

  // The level in the white circle. 50 is centred by its ink; 41–49 by the font's own spacing at
  // a fixed baseline, which the owner preferred (centring by ink moves "41" right, as a "1" has
  // room on its left).
  const ink = measure(String(level), NUMBER_FONT(red));
  const [x, y] = red
    ? [110 - (ink.right - ink.left) / 2, 110 + (ink.ascent - ink.descent) / 2]
    : [110, 134.5];
  const number =
    `<text x="${x}" y="${y}" ` +
    `text-anchor="middle" fill="${digit}" font-family="Arial, Helvetica, sans-serif" ` +
    `font-size="${red ? 72 : 68}" font-weight="${red ? 600 : 500}">${level}</text>`;

  // "2025" along the bottom of the band, each glyph's ink centred on one circle: the middle of
  // the band's solid colour (r 51, where the glow around the white centre has faded, to the gold
  // at r 64.5), then 1.3 units in, as the owner asked, and spread evenly about the bottom.
  const rYear = (51 + 64.5) / 2 + 0.15 - 1.3;
  const step = (measure("0", YEAR_FONT).advance + 4) / rYear;
  const year = red
    ? ""
    : [..."2025"]
        .map((c, i) => {
          const t = measure(c, YEAR_FONT);
          // 0.64 units right: the glyphs' ink sits that far left of centre otherwise.
          const theta = Math.PI / 2 + (1.5 - i) * step - 0.64 / rYear;
          const x = 110 + rYear * Math.cos(theta);
          const y = 110 + rYear * Math.sin(theta);
          return (
            `<text transform="translate(${x} ${y}) rotate(${(theta * 180) / Math.PI - 90})" ` +
            `x="${-(t.right - t.left) / 2}" y="${(t.ascent - t.descent) / 2}" text-anchor="middle" ` +
            `fill="#f4fffb" opacity="0.92" font-family="Arial, Helvetica, sans-serif" ` +
            `font-size="14" font-weight="700">${c}</text>`
          );
        })
        .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 220" width="${SIZE}" height="${SIZE}">
  <defs>
    <linearGradient id="gold" x1="0.35" y1="0" x2="0.6" y2="1">
      <stop offset="0" stop-color="#fff27a"/>
      <stop offset="0.45" stop-color="#ffe94f"/>
      <stop offset="0.75" stop-color="#ffdc22"/>
      <stop offset="1" stop-color="#ffd408"/>
    </linearGradient>
    <radialGradient id="shine" cx="0.3" cy="0.22" r="0.6">
      <stop offset="0" stop-color="#fffbd2" stop-opacity="0.7"/>
      <stop offset="1" stop-color="#fffbd2" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="band" x1="0.25" y1="0" x2="0.7" y2="1">
      <stop offset="0" stop-color="${band[0]}"/>
      <stop offset="0.6" stop-color="${band[1]}"/>
      <stop offset="1" stop-color="${band[2]}"/>
    </linearGradient>
    <radialGradient id="center" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#ffffff"/>
      <stop offset="0.8" stop-color="${centerMid}"/>
      <stop offset="1" stop-color="${centerEdge}"/>
    </radialGradient>
    <filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.6"/></filter>
  </defs>
  <circle cx="110" cy="110" r="104" fill="#fff6c4" opacity="0.55" filter="url(#soft)"/>
  <circle cx="110" cy="110" r="100" fill="url(#gold)"/>
  <circle cx="110" cy="110" r="100" fill="url(#shine)"/>
  <circle cx="110" cy="110" r="99" fill="none" stroke="#eed46a" stroke-width="1.8"/>
  <circle cx="110" cy="110" r="90" fill="none" stroke="#e6c83c" stroke-width="2.6" opacity="0.85"/>
  <circle cx="110" cy="110" r="86.5" fill="none" stroke="#fff6a0" stroke-width="1.8" opacity="0.8"/>
  <circle cx="110" cy="110" r="69.5" fill="none" stroke="#d9bd4c" stroke-width="2.2"/>
  <circle cx="110" cy="110" r="66" fill="none" stroke="${red ? "#ffe0a8" : "#e2fbb4"}" stroke-width="5" filter="url(#soft)"/>
  <circle cx="110" cy="110" r="64.5" fill="url(#band)"/>
  <circle cx="110" cy="110" r="46" fill="url(#center)"/>
  <circle cx="110" cy="110" r="46" fill="none" stroke="${centerEdge}" stroke-width="3" opacity="0.8" filter="url(#soft)"/>
  ${sparkle(172, 86, 8)}${sparkle(143, 88, 7)}${sparkle(124, 85, 5)}${sparkle(42, 86, 7.5)}${sparkle(352, 85, 7)}${sparkle(228, 89, 4.5)}
  ${number}
  ${year}
</svg>`;
}

mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: SIZE, height: SIZE } });

// Ink boxes from the browser's own text engine, for the Arial the pictures use.
const inks = new Map<string, Ink>();
const texts: [string, string][] = [
  ...Array.from({ length: 10 }, (_, i): [string, string] => [String(41 + i), NUMBER_FONT(i === 9)]),
  ...["2", "0", "5"].map((c): [string, string] => [c, YEAR_FONT]),
];
for (const [text, font] of texts) {
  inks.set(
    `${font}|${text}`,
    await page.evaluate(
      ([text, font]) => {
        const ctx = document.createElement("canvas").getContext("2d")!;
        ctx.font = font;
        ctx.textAlign = "center";
        const t = ctx.measureText(text);
        return {
          left: t.actualBoundingBoxLeft,
          right: t.actualBoundingBoxRight,
          ascent: t.actualBoundingBoxAscent,
          descent: t.actualBoundingBoxDescent,
          advance: t.width,
        };
      },
      [text, font],
    ),
  );
}
const measure: Measure = (text, font) => inks.get(`${font}|${text}`)!;

for (let level = 41; level <= 50; level++) {
  await page.setContent(
    `<html><body style="margin:0;background:transparent">${svg(level, measure)}</body></html>`,
  );
  await page
    .locator("svg")
    .screenshot({ path: `${outDir}/legacy-50-${level}.png`, omitBackground: true });
}
await browser.close();
console.log(`Wrote 10 pictures to ${outDir}.`);
