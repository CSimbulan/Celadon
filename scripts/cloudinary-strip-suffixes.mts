// One-time (repeatable) cleanup: strips Cloudinary's random "_xxxxxx" suffix from every file in
// the "Pokemon" folder, so the app can build image URLs straight from the game's own file names
// ("pm890.icon.png") without a lookup list (see src/lib/game-images.ts's pokemonImage).
// Needs CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET in .env.local (Cloudinary Console > Settings
// > API Keys) — only for this script; the app itself never calls Cloudinary's API.
//
// Defaults to a dry run: lists what it would rename, touches nothing. Renaming is not easily
// undone — the old suffixed URL stops working — so check the dry-run list first, then pass
// --apply to rename for real. New uploads need "Unique filename" turned off in Cloudinary so they
// don't get a suffix in the first place; re-run this (still safe) if any slip through.
//   npm run images:fix-names            (dry run)
//   npm run images:fix-names -- --apply (renames for real)

import { createHash } from "node:crypto";
import nextEnv from "@next/env";

nextEnv.loadEnvConfig(process.cwd());

const CLOUD_NAME = "dqhd5slcy";
const FOLDER = "Pokemon";
/** Cloudinary's "keep filename unique" suffix: an underscore then 6 lowercase letters/digits. */
const SUFFIX_RE = /^(.+)_([a-z0-9]{6})$/;

const apply = process.argv.includes("--apply");

function credentials(): { key: string; secret: string } {
  const key = process.env.CLOUDINARY_API_KEY?.trim();
  const secret = process.env.CLOUDINARY_API_SECRET?.trim();
  if (!key || !secret) {
    throw new Error("Set CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET in .env.local first.");
  }
  return { key, secret };
}

type ListPage = { resources: { public_id: string }[]; next_cursor?: string };

async function listPublicIds(key: string, secret: string): Promise<string[]> {
  const auth = Buffer.from(`${key}:${secret}`).toString("base64");
  const ids: string[] = [];
  let cursor: string | undefined;
  do {
    const url = new URL(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/resources/image/upload`);
    url.searchParams.set("prefix", `${FOLDER}/`);
    url.searchParams.set("max_results", "500");
    if (cursor) url.searchParams.set("next_cursor", cursor);
    const res = await fetch(url, { headers: { Authorization: `Basic ${auth}` } });
    if (!res.ok) throw new Error(`Cloudinary answered ${res.status}: ${await res.text()}`);
    const page = (await res.json()) as ListPage;
    ids.push(...page.resources.map((r) => r.public_id));
    cursor = page.next_cursor;
  } while (cursor);
  return ids;
}

/** Cloudinary's standard signed-request signature: sha1 of the sorted params, then the secret. */
function sign(params: Record<string, string>, secret: string): string {
  const toSign = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join("&");
  return createHash("sha1")
    .update(toSign + secret)
    .digest("hex");
}

async function rename(from: string, to: string, key: string, secret: string): Promise<void> {
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const params = { from_public_id: from, timestamp, to_public_id: to };
  const signature = sign(params, secret);
  const body = new URLSearchParams({ ...params, api_key: key, signature });
  const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/rename`, {
    method: "POST",
    body,
  });
  if (!res.ok) throw new Error(`${res.status}: ${await res.text()}`);
}

const { key, secret } = credentials();
const ids = await listPublicIds(key, secret);

const renames: { from: string; to: string }[] = [];
const alreadyClean: string[] = [];
for (const id of ids) {
  const name = id.slice(FOLDER.length + 1); // strip "Pokemon/"
  const match = SUFFIX_RE.exec(name);
  if (!match) {
    alreadyClean.push(id);
    continue;
  }
  const [, base] = match;
  renames.push({ from: id, to: `${FOLDER}/${base}` });
}

console.log(
  `${renames.length} file(s) to rename, ${alreadyClean.length} already without a suffix.`,
);

if (!apply) {
  console.log("\nDry run — nothing changed. Preview:");
  for (const { from, to } of renames.slice(0, 20)) console.log(`  ${from}  ->  ${to}`);
  if (renames.length > 20) console.log(`  … and ${renames.length - 20} more`);
  console.log("\nRun again with --apply to rename for real.");
  process.exit(0);
}

let ok = 0;
const failed: { from: string; to: string; error: string }[] = [];
for (const { from, to } of renames) {
  try {
    await rename(from, to, key, secret);
    ok++;
    console.log(`Renamed ${from} -> ${to}`);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    failed.push({ from, to, error: message });
    console.log(`Failed ${from} -> ${to}: ${message}`);
  }
  // Stay well under Cloudinary's rate limit.
  await new Promise((resolve) => setTimeout(resolve, 150));
}

console.log(`\nRenamed ${ok} of ${renames.length}.`);
if (failed.length > 0) {
  console.log(`${failed.length} failed (see above) — re-run with --apply to retry just those.`);
}
