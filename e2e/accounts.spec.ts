import { expect, test, type Page } from "@playwright/test";
import { addNote, openAddNote } from "./notes";

// The General tab on dev:memory: each test signs in as a fresh dev user, so it starts empty.

async function signIn(page: Page) {
  await page.goto("/signin?next=%2Faccounts");
  await page
    .getByLabel("Dev Email")
    .fill(`trainer-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@example.test`);
  await page.getByRole("button", { name: "Sign In (Dev)" }).click();
  await expect(page.getByRole("heading", { name: "Accounts", level: 1 })).toBeVisible();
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

test("counts show when they last changed; the table fits a 1440px screen", async ({
  page,
  isMobile,
}) => {
  await signIn(page);
  // 15 W's: the widest name allowed. The counts are the widest that are realistic: four digits,
  // and five for coins (a bigger number widens its column).
  await addAccount(page, "WWWWWWWWWWWWWWW", {
    Level: "80",
    "Friend Code": "1234 5678 9012",
    "Referral Code": "ABCD1234EF",
    "Raid Passes": "9999",
    "Remote Raid Passes": "9999",
    "Max Particles": "9999",
    "Rare Candy": "9999",
    "Rare Candy XL": "9999",
  });

  // Rare Candy entered when adding counts as updated then.
  const candy = page.getByRole("button", { name: "Rare Candy for WWWWWWWWWWWWWWW: 9999. Edit" });
  await candy.hover();
  await expect(candy).toHaveAttribute("title", /^Updated just now \(/);

  // Every count's heading is a picture that keeps its name, in a box of the same size.
  for (const name of [
    "Raid Passes",
    "Remote Raid Passes",
    "Max Particles",
    "Coins",
    "Rare Candy",
    "Rare Candy XL",
  ]) {
    const picture = page
      .getByRole("columnheader", { name, exact: true })
      .getByRole("img", { name, exact: true });
    await expect(picture).toHaveAttribute("title", name);
    const box = await picture.boundingBox();
    expect([box?.width, box?.height]).toEqual([36, 28]);
  }

  // Coins were left at 0, so they've never been updated; a new number stamps the time.
  const coins = page.getByRole("button", { name: "Coins for WWWWWWWWWWWWWWW: 0. Edit" });
  await coins.hover();
  await expect(coins).toHaveAttribute("title", "Not updated yet");
  await coins.click();
  await page.getByRole("textbox", { name: "Coins for WWWWWWWWWWWWWWW" }).fill("99999");
  await page.keyboard.press("Enter");
  const saved = page.getByRole("button", { name: "Coins for WWWWWWWWWWWWWWW: 99999. Edit" });
  await saved.hover();
  await expect(saved).toHaveAttribute("title", /^Updated just now \(/);

  // Still there after a reload (the server keeps the time).
  await page.reload();
  await saved.hover();
  await expect(saved).toHaveAttribute("title", /^Updated (just now|1 minute ago) \(/);

  // With the side nav open, a 1440px window shows every column without scrolling sideways.
  if (isMobile) return;
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(page.locator("#side-nav")).toBeVisible();
  const overflow = await page.locator("table").evaluate((table) => {
    const box = table.closest(".overflow-x-auto")!;
    return box.scrollWidth - box.clientWidth;
  });
  expect(overflow).toBe(0);

  // On a wider screen the table stretches to fill its box.
  await page.setViewportSize({ width: 2200, height: 900 });
  const gap = await page.locator("table").evaluate((table) => {
    const box = table.closest(".overflow-x-auto")!;
    return box.clientWidth - table.getBoundingClientRect().width;
  });
  expect(gap).toBeLessThan(1);
});

test("notes on an account show in the feed, High first, done hidden", async ({ page }) => {
  await signIn(page);
  await addAccount(page, "Brock");

  await page.getByRole("button", { name: "Notes for Brock" }).click();
  const dialog = page.getByRole("dialog", { name: "Brock Notes · Accounts" });
  const adding = await openAddNote(page, dialog);
  await adding.getByRole("button", { name: "Save" }).click();
  await expect(adding.getByText("Write something first")).toBeVisible();
  await adding.getByLabel("Note", { exact: true }).fill("Spend remote passes");
  await adding.getByRole("button", { name: "Save" }).click();
  await expect(adding).toBeHidden();

  await addNote(page, dialog, "Catch more Unown", { high: true });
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
