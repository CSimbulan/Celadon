import { chromium, type FullConfig, type Page } from "@playwright/test";
import { fileFilters, pagesToWarm } from "./warm-up-pages";

// Warms up the dev server before any test runs. `next dev` compiles each page the first time
// it's opened and tells open pages to reload when it finishes; on a cold server that reloaded
// test pages again and again before they could be used. Opening every page once here, until it
// stops reloading, means the tests only ever see compiled pages. A run of only some test files
// opens only their pages (see warm-up-pages.ts).

/** Pages that work signed out, opened before signing in. */
const SIGNED_OUT = ["/", "/signup", "/forgot-password", "/reset-password", "/privacy"];

/** Wait until the page has gone `quietMs` without navigating (or give up after `maxMs`). */
async function settle(page: Page, quietMs = 2500, maxMs = 90_000) {
  const started = Date.now();
  let last = Date.now();
  const onNavigate = () => (last = Date.now());
  page.on("framenavigated", onNavigate);
  try {
    await page.waitForLoadState("load", { timeout: maxMs }).catch(() => {});
    while (Date.now() - last < quietMs && Date.now() - started < maxMs) {
      await page.waitForTimeout(250);
    }
  } finally {
    page.off("framenavigated", onNavigate);
  }
}

async function visit(page: Page, path: string) {
  // Only wait for the response: while the server compiles, the page may reload before "load".
  // A late reload of the previous page can also interrupt the move: then try again.
  for (let attempt = 1; ; attempt++) {
    try {
      await page.goto(path, { waitUntil: "commit", timeout: 90_000 });
      break;
    } catch (err) {
      if (attempt >= 5 || !String(err).includes("interrupted by another navigation")) throw err;
      await settle(page);
    }
  }
  await settle(page);
}

/**
 * Sign in with the dev login. On a cold server the sign-in page can reload while the click is
 * being handled (signing in compiles more code), losing it, so start over a few times.
 */
async function signIn(page: Page) {
  for (let attempt = 1; ; attempt++) {
    try {
      await visit(page, "/signin?next=%2Faccounts");
      await page.getByLabel("Dev Email").fill("warm-up@example.test", { timeout: 30_000 });
      await page.getByRole("button", { name: "Sign In (Dev)" }).click({ timeout: 30_000 });
      await page.waitForURL(/\/accounts$/, { timeout: 45_000 });
      await settle(page);
      return;
    } catch (err) {
      if (attempt >= 4) throw err;
      console.log(`[warm-up] Sign-in attempt ${attempt} didn't finish, trying again`);
    }
  }
}

export default async function globalSetup(config: FullConfig) {
  const baseURL = config.projects[0]!.use.baseURL!;
  const browser = await chromium.launch();
  const page = await browser.newPage({ baseURL });
  // Only the pages the chosen test files need (all of them for a full run).
  const pages = pagesToWarm(fileFilters(process.argv));
  console.log(`[warm-up] Opening /signin, /accounts${pages.length ? `, ${pages.join(", ")}` : ""}`);
  try {
    for (const path of pages.filter((p) => SIGNED_OUT.includes(p))) await visit(page, path);
    // Sign in with the dev login, then open the signed-in pages.
    await signIn(page);
    await page.getByRole("button", { name: "Add Account" }).first().click();
    await settle(page);
    for (const path of pages.filter((p) => !SIGNED_OUT.includes(p))) await visit(page, path);
  } finally {
    await browser.close();
  }
}
