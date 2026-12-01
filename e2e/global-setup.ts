import { chromium, type FullConfig, type Page } from "@playwright/test";

// Warms up the dev server before any test runs. `next dev` compiles each page the first time
// it's opened and tells open pages to reload when it finishes; on a cold server that reloaded
// test pages again and again before they could be used. Opening every page once here, until it
// stops reloading, means the tests only ever see compiled pages.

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

export default async function globalSetup(config: FullConfig) {
  const baseURL = config.projects[0]!.use.baseURL!;
  const browser = await chromium.launch();
  const page = await browser.newPage({ baseURL });
  try {
    for (const path of ["/", "/signup", "/forgot-password", "/reset-password", "/privacy"]) {
      await visit(page, path);
    }
    // Sign in with the dev login, then open the signed-in pages.
    await visit(page, "/signin?next=%2Faccounts");
    await page.getByLabel("Dev Email").fill("warm-up@example.test");
    await page.getByRole("button", { name: "Sign In (Dev)" }).click();
    await page.waitForURL(/\/accounts$/, { timeout: 90_000 });
    await settle(page);
    await page.getByRole("button", { name: "Add Account" }).first().click();
    await settle(page);
    await visit(page, "/lucky");
    await visit(page, "/battle");
    await visit(page, "/battle/fire");
    await visit(page, "/trade");
    await visit(page, "/unown");
    await visit(page, "/medals");
    await visit(page, "/settings");
    await visit(page, "/verify-email");
    await visit(page, "/dev/pokemon");
  } finally {
    await browser.close();
  }
}
