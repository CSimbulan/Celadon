import { expect, test } from "@playwright/test";

// Light is the default even when the system is dark; the account menu switches it per device, and
// the choice survives a reload (applied before the first paint, so no flash of the wrong theme).

test.use({ colorScheme: "dark" });

test("light by default, switch to dark and system from the account menu", async ({ page }) => {
  const html = page.locator("html");
  const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);

  await page.goto("/signin?next=%2Faccounts");
  await expect(html).toHaveAttribute("data-theme", "light");
  expect(await background()).toBe("rgb(172, 225, 175)");

  await page.getByLabel("Dev Email").fill(`theme-${Date.now()}@example.test`);
  await page.getByRole("button", { name: "Sign In (Dev)" }).click();
  await expect(page.getByRole("heading", { name: "Accounts", level: 1 })).toBeVisible();

  const menu = page.getByRole("button", { name: "Account Menu" });
  await menu.click();
  await expect(page.getByRole("menuitem", { name: "Light" })).toHaveAttribute(
    "aria-current",
    "true",
  );
  await page.getByRole("menuitem", { name: "Dark" }).click();
  await expect(html).toHaveAttribute("data-theme", "dark");
  expect(await background()).toBe("rgb(23, 50, 41)");

  await page.reload();
  await expect(html).toHaveAttribute("data-theme", "dark");
  await menu.click();
  await expect(page.getByRole("menuitem", { name: "Dark" })).toHaveAttribute(
    "aria-current",
    "true",
  );

  // System follows the (emulated, dark) system setting.
  await page.getByRole("menuitem", { name: "System" }).click();
  await expect(html).toHaveAttribute("data-theme", "system");
  expect(await background()).toBe("rgb(23, 50, 41)");
  await page.emulateMedia({ colorScheme: "light" });
  expect(await background()).toBe("rgb(172, 225, 175)");
});
