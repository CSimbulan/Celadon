import { expect, test } from "@playwright/test";

test("the landing page shows the app and every team", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "All your Pokémon GO accounts in one dashboard" }),
  ).toBeVisible();
  const teams = page.getByRole("list", { name: "Teams" });
  for (const team of ["Mystic", "Valor", "Instinct", "No Team"]) {
    await expect(teams.getByText(team, { exact: true })).toBeVisible();
  }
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
