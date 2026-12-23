import { expect, test } from "@playwright/test";

test("the landing page shows the app, and Learn More scrolls to the cards", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "All your Pokémon GO accounts in one dashboard" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Create Account" })).toHaveAttribute(
    "href",
    "/signup",
  );
  await expect(page.getByRole("link", { name: "Log In" })).toHaveAttribute("href", "/signin");

  // The three screenshots, and the note that they aren't real accounts.
  for (const name of [/^Fire battle parties/, /^The Accounts table/, /^The Outbox on a phone/]) {
    const shot = page.getByRole("img", { name });
    await expect(shot).toBeVisible();
    await expect
      .poll(() => shot.evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBeGreaterThan(0);
  }
  await expect(page.getByText("Screenshots show example data, not real accounts.")).toBeVisible();

  // The first section fits the screen, on phones too: Learn More shows without scrolling.
  const cards = page.getByRole("heading", { name: "Every Account, Covered" });
  const learnMore = page.getByRole("link", { name: "Learn More" });
  await expect(learnMore).toBeInViewport({ ratio: 1 });
  await expect(cards).not.toBeInViewport();
  await learnMore.click();
  await expect(cards).toBeInViewport();
  await expect(page.getByRole("heading", { level: 3 })).toHaveText([
    "Accounts",
    "Lucky Chart",
    "Battle Parties",
    "Outbox",
    "Wishlist",
    "Unown Tracker",
    "Medals",
  ]);

  // Nothing wider than the screen (phones included).
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test("the health check reaches the database", async ({ request }) => {
  const res = await request.get("/api/health");
  expect(res.status()).toBe(200);
  expect(await res.json()).toEqual({ ok: true });
});
