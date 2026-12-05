import { expect, test } from "@playwright/test";

// Celadon is the default even when the system is dark; the Settings page switches the theme per
// device, and the choice survives a reload (applied before the first paint, so no flash of the
// wrong theme).

test.use({ colorScheme: "dark" });

test("Celadon by default, switch themes on the Settings page", async ({ page }, testInfo) => {
  const html = page.locator("html");
  const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);

  await page.goto("/signin?next=%2Fsettings");
  await expect(html).toHaveAttribute("data-theme", "light");
  expect(await background()).toBe("rgb(172, 225, 175)");

  await page
    .getByLabel("Dev Email")
    .fill(`theme-${testInfo.project.name}-${Date.now()}@example.test`);
  await page.getByRole("button", { name: "Sign In (Dev)" }).click();
  await expect(page.getByRole("heading", { name: "Settings", level: 1 })).toBeVisible();

  // The account menu no longer has the theme.
  await page.getByRole("button", { name: "Account Menu" }).click();
  await expect(page.getByRole("menuitem", { name: "Settings" })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: /Dark|Forest|System/ })).toHaveCount(0);
  await page.keyboard.press("Escape");

  const themes = page.getByRole("group", { name: "Theme" });
  await expect(themes.getByRole("radio")).toHaveCount(9);
  await expect(themes.getByRole("radio", { name: "Celadon" })).toBeChecked();

  // A dark theme: its colors, and Tailwind's dark: classes with it.
  await themes.getByText("Midnight", { exact: true }).click();
  await expect(html).toHaveAttribute("data-theme", "midnight");
  expect(await background()).toBe("rgb(15, 30, 51)");

  await page.reload();
  await expect(html).toHaveAttribute("data-theme", "midnight");
  await expect(themes.getByRole("radio", { name: "Midnight" })).toBeChecked();

  // A light one.
  await themes.getByText("Sky", { exact: true }).click();
  await expect(html).toHaveAttribute("data-theme", "sky");
  expect(await background()).toBe("rgb(255, 255, 255)");

  // System follows the (emulated, dark) system setting: Forest, or Celadon when light.
  await themes.getByText("System", { exact: true }).click();
  await expect(html).toHaveAttribute("data-theme", "system");
  expect(await background()).toBe("rgb(23, 50, 41)");
  await page.emulateMedia({ colorScheme: "light" });
  expect(await background()).toBe("rgb(172, 225, 175)");
});
