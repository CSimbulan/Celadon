import { expect, test, type Page } from "@playwright/test";

// Bulk accounts on dev:memory: made with Create Bulk Accounts (or Add Account's checkbox), hidden
// on every page until that page's Show bulk accounts switch is on (remembered per page).

async function signIn(page: Page) {
  await page.goto("/signin?next=%2Faccounts");
  await page
    .getByLabel("Dev Email")
    .fill(`trainer-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@example.test`);
  await page.getByRole("button", { name: "Sign In (Dev)" }).click();
  await expect(page.getByRole("heading", { name: "Accounts", level: 1 })).toBeVisible();
}

/** An account's row on General (its name cell). */
const row = (page: Page, name: string) =>
  page.getByRole("button", { name: `Name for ${name}: ${name}. Edit` });

/** An account name shown in the page itself (the side nav lists every account too). */
const inMain = (page: Page, name: string) => page.locator("main").getByText(name, { exact: true });

const showBulk = (page: Page) => page.getByRole("switch", { name: /Show bulk accounts/ });

test("create bulk accounts, hidden until each page's switch is on", async ({ page }) => {
  await signIn(page);

  // One normal account, and one already named like a bulk one.
  await page.getByRole("button", { name: "Add Account" }).first().click();
  let dialog = page.getByRole("dialog", { name: "Add Account" });
  await dialog.getByLabel("Name").fill("Ash");
  await dialog.getByRole("button", { name: "Add Account" }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole("button", { name: "Add Account" }).first().click();
  await dialog.getByLabel("Name").fill("zz01");
  await dialog.getByRole("button", { name: "Add Account" }).click();
  await expect(dialog).toBeHidden();

  await page.getByRole("button", { name: "Create Bulk Accounts" }).click();
  dialog = page.getByRole("dialog", { name: "Create Bulk Accounts" });
  await dialog.getByLabel("Name Prefix").fill("zz");
  // By default they go in a new group named after the prefix.
  await expect(dialog.getByLabel("Group", { exact: true })).toHaveValue("__new__");
  await expect(dialog.getByLabel("New Group Name")).toHaveValue("zz");
  await dialog.getByLabel("Last Number").fill("100");
  await dialog.getByLabel("Digits").fill("2");
  await dialog.getByRole("button", { name: "Create Accounts" }).click();
  await expect(dialog.getByText("100 needs at least 3 digits")).toBeVisible();

  await dialog.getByLabel("Last Number").fill("3");
  await dialog.getByRole("radio", { name: "1" }).check();
  await expect(dialog.getByText("Creates 3 bulk accounts: zz01 to zz03.")).toBeVisible();
  await dialog.getByRole("button", { name: "Create Accounts" }).click();
  await expect(dialog.getByText("Created 2 bulk accounts.")).toBeVisible();
  await expect(dialog.getByText("zz01", { exact: true })).toBeVisible(); // skipped
  await dialog.getByRole("button", { name: "Exit" }).click();
  await expect(dialog).toBeHidden();

  // General hides them; the switch shows them, and it's remembered after a reload.
  await expect(row(page, "Ash")).toBeVisible();
  await expect(row(page, "zz02")).toHaveCount(0);
  await showBulk(page).check();
  await expect(row(page, "zz02")).toBeVisible();
  await page.reload();
  await expect(row(page, "zz03")).toBeVisible();

  // Unmark one from its row menu: it stays visible with the switch off.
  await page.getByRole("button", { name: "More for zz03" }).click();
  await page.getByRole("menuitem", { name: "Unmark as Bulk" }).click();
  await showBulk(page).uncheck();
  await expect(row(page, "zz03")).toBeVisible();
  await expect(row(page, "zz02")).toHaveCount(0);

  // Another page has its own switch, off at first.
  await page.goto("/lucky");
  // zz03 (no longer bulk) is a row on desktop and a friend in Ash's list on phones.
  await expect(inMain(page, "zz03").first()).toBeAttached();
  await expect(inMain(page, "zz02")).toHaveCount(0);
  await expect(showBulk(page)).not.toBeChecked();
  await showBulk(page).check();
  await expect(inMain(page, "zz02").first()).toBeAttached();

  // Delete Bulk Accounts on General: filter, select what's shown, confirm.
  await page.goto("/accounts");
  await page.getByRole("button", { name: "Delete Bulk Accounts" }).click();
  dialog = page.getByRole("dialog", { name: "Delete Bulk Accounts" });
  await expect(dialog.getByRole("button", { name: "Delete" })).toBeDisabled();
  await dialog.getByLabel("Filter by Name").fill("zz");
  await dialog.getByRole("button", { name: "Select Shown" }).click();
  await expect(dialog.getByText("1 of 1 selected")).toBeVisible();
  await dialog.getByRole("button", { name: "Delete" }).click();
  const confirm = page.getByRole("dialog", { name: "Delete 1 Bulk Account?" });
  await confirm.getByRole("button", { name: "Delete" }).click();
  await expect(confirm).toBeHidden();
  await expect(page.getByRole("button", { name: "Delete Bulk Accounts" })).toHaveCount(0);
  await expect(row(page, "zz03")).toBeVisible(); // unmarked earlier, so kept
  await expect(row(page, "zz02")).toHaveCount(0);
});
