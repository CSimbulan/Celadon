import { expect, test, type Page } from "@playwright/test";

// The General tab on dev:memory: each test signs in as a fresh dev user, so it starts empty.

async function signIn(page: Page) {
  await page.goto("/signin?next=%2Faccounts");
  await page
    .getByLabel("Dev Email")
    .fill(`trainer-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@example.test`);
  await page.getByRole("button", { name: "Sign In (Dev)" }).click();
  await expect(page.getByRole("heading", { name: "General" })).toBeVisible();
}

async function addAccount(page: Page, name: string, fields: Record<string, string> = {}) {
  await page.getByRole("button", { name: "Add Account" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Add Account" });
  await dialog.getByLabel("Name").fill(name);
  for (const [label, value] of Object.entries(fields)) {
    await dialog.getByLabel(label, { exact: true }).fill(value);
  }
  await dialog.getByRole("button", { name: "Add Account" }).click();
  await expect(dialog).toBeHidden();
}

const rowNames = (page: Page) =>
  page
    .locator("tbody tr")
    .evaluateAll((rows) =>
      rows.map((r) => r.querySelector('button[aria-label^="Name for"]')?.textContent ?? ""),
    );

test("add accounts, edit cells in place, sort and delete", async ({ page }) => {
  await signIn(page);
  await expect(page.getByText("No accounts yet")).toBeVisible();

  // A friend code that's too short is refused before anything is saved.
  await page.getByRole("button", { name: "Add Account" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Add Account" });
  await dialog.getByLabel("Name").fill("Ash");
  await dialog.getByLabel("Friend Code").fill("1234");
  await dialog.getByRole("button", { name: "Add Account" }).click();
  await expect(dialog.getByText("A friend code is 12 digits")).toBeVisible();
  await dialog.getByLabel("Friend Code").fill("1234 5678 9012");
  await dialog.getByRole("button", { name: "Add Account" }).click();
  await expect(dialog).toBeHidden();

  await addAccount(page, "Misty", { Level: "45", "Raid Passes": "12" });
  await expect(
    page.getByRole("button", { name: "Friend code for Ash: 1234 5678 9012. Edit" }),
  ).toBeVisible();
  expect(await rowNames(page)).toEqual(["Ash", "Misty"]);

  // Spreadsheet editing: a level of 90 is refused, 30 is saved; Escape cancels.
  await page.getByRole("button", { name: "Level for Ash: 1. Edit" }).click();
  await page.getByRole("textbox", { name: "Level for Ash" }).fill("90");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Level must be 1 to 80")).toBeVisible();
  await page.getByRole("textbox", { name: "Level for Ash" }).fill("30");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Level for Ash: 30. Edit" })).toBeVisible();

  await page.getByRole("button", { name: "Raid Passes for Misty: 12. Edit" }).click();
  await page.getByRole("textbox", { name: "Raid Passes for Misty" }).fill("0");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Raid Passes for Misty: 12. Edit" })).toBeVisible();

  await page.getByLabel("Team for Misty").selectOption("MYSTIC");

  // Saved: still there after a reload.
  await page.reload();
  await expect(page.getByRole("button", { name: "Level for Ash: 30. Edit" })).toBeVisible();
  await expect(page.getByLabel("Team for Misty")).toHaveValue("MYSTIC");

  // Sort by level (biggest first), then back to the owner's order.
  await page.getByRole("button", { name: "Level", exact: true }).click();
  expect(await rowNames(page)).toEqual(["Misty", "Ash"]);
  await page.getByRole("button", { name: "Your Order" }).click();
  expect(await rowNames(page)).toEqual(["Ash", "Misty"]);

  // Reorder with the keyboard: pick up Misty's grip, move up, drop.
  // Each step waits for what a screen reader announces.
  const announcement = page.locator("[role=status][aria-live=assertive]");
  await page.getByRole("button", { name: "Drag Misty" }).focus();
  await page.keyboard.press("Space");
  await expect(announcement).toContainText("Misty");
  await page.keyboard.press("ArrowUp");
  await expect(announcement).toHaveText("Misty moved to position 1 of 2.");
  await page.keyboard.press("Space");
  await expect(announcement).toHaveText("Dropped Misty at position 1 of 2.");
  await expect.poll(() => rowNames(page)).toEqual(["Misty", "Ash"]);
  await page.reload();
  await expect.poll(() => rowNames(page)).toEqual(["Misty", "Ash"]);

  // Search: part of a friend code finds Ash (dragging is off meanwhile), a team chip finds Misty.
  const search = page.getByRole("combobox", { name: "Search" });
  await search.fill("5678 90");
  await expect.poll(() => rowNames(page)).toEqual(["Ash"]);
  await expect(page.getByRole("button", { name: "Drag Ash" })).toHaveCount(0);
  await search.fill("myst");
  await page
    .getByRole("listbox", { name: "Suggestions" })
    .getByRole("option", { name: /^Mystic/ })
    .click();
  await expect.poll(() => rowNames(page)).toEqual(["Misty"]);
  await page.getByRole("button", { name: "Clear Search" }).click();
  await search.fill("zzz");
  await expect(page.getByText("Nothing matches. Try another search.")).toBeVisible();
  await page.getByRole("button", { name: "Clear Search" }).click();
  await expect.poll(() => rowNames(page)).toEqual(["Misty", "Ash"]);

  // Delete asks first.
  await page.getByRole("button", { name: "More for Ash" }).click();
  await page.getByRole("menuitem", { name: "Delete Account" }).click();
  await page
    .getByRole("dialog", { name: "Delete Ash?" })
    .getByRole("button", { name: "Delete" })
    .click();
  await expect.poll(() => rowNames(page)).toEqual(["Misty"]);
});

test("notes on an account show in the feed, High first, done hidden", async ({ page }) => {
  await signIn(page);
  await addAccount(page, "Brock");

  await page.getByRole("button", { name: "Notes for Brock" }).click();
  const dialog = page.getByRole("dialog", { name: "Brock Notes · General" });
  await dialog.getByRole("button", { name: "Add Note" }).click();
  await expect(dialog.getByText("Write something first")).toBeVisible();

  await dialog.getByLabel("New Note").fill("Spend remote passes");
  await dialog.getByRole("button", { name: "Add Note" }).click();
  await dialog.getByLabel("New Note").fill("Catch more Unown");
  await dialog.getByLabel("High priority").check();
  await dialog.getByRole("button", { name: "Add Note" }).click();
  await expect(dialog.getByRole("listitem")).toHaveCount(2);
  await dialog.getByRole("button", { name: "Exit" }).click();

  await expect(page.getByRole("button", { name: "Notes for Brock (2 open)" })).toBeVisible();
  const feed = page.getByRole("list", { name: "Notes feed" });
  await expect(feed.getByRole("listitem")).toHaveText([/Catch more Unown/, /Spend remote passes/]);

  await feed
    .getByRole("listitem")
    .filter({ hasText: "Catch more Unown" })
    .getByRole("checkbox", { name: "Done" })
    .check();
  await expect(feed.getByRole("listitem")).toHaveText([/Spend remote passes/]);
  await page.getByLabel("Show done").check();
  await expect(feed.getByRole("listitem")).toHaveCount(2);
  await expect(page.getByRole("button", { name: "Notes for Brock (1 open)" })).toBeVisible();
});
