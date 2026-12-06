import { expect, test, type Page } from "@playwright/test";
import { openAddNote } from "./notes";
import { openTab } from "./tabs";

// Home (signed in) on dev:memory: what needs doing, grouped, and Customize Home. Each test signs
// in as a fresh dev user. (home.spec.ts is the signed-out landing page.)

async function signIn(page: Page) {
  await page.goto("/signin");
  await page
    .getByLabel("Dev Email")
    .fill(`home-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@example.test`);
  await page.getByRole("button", { name: "Sign In (Dev)" }).click();
  // Signing in lands on Home.
  await expect(page).toHaveURL(/\/home$/);
  await expect(page.getByRole("heading", { name: "Home", level: 1 })).toBeVisible();
}

async function addAccount(page: Page, name: string) {
  await page.getByRole("button", { name: "Add Account" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Add Account" });
  await dialog.getByLabel("Name").fill(name);
  await dialog.getByRole("button", { name: "Add Account" }).click();
  await expect(dialog).toBeHidden();
}

/** A local date `days` from today, as the date box takes it. */
function localDate(days: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

async function addNote(
  page: Page,
  account: string,
  text: string,
  options: { due?: number; high?: boolean; tag?: string } = {},
) {
  await page.getByRole("button", { name: `Notes for ${account}` }).click();
  const dialog = page.getByRole("dialog", { name: `${account} Notes · Accounts` });
  const adding = await openAddNote(page, dialog);
  await adding.getByLabel("Note", { exact: true }).fill(text);
  if (options.high) await adding.getByLabel("High priority").check();
  if (options.tag) {
    await adding.getByRole("button", { name: "Tags" }).click();
    await page
      .getByRole("listbox", { name: "Tags" })
      .getByRole("option", { name: options.tag, exact: true })
      .click();
    await page.keyboard.press("Escape");
  }
  if (options.due !== undefined) {
    await adding.getByLabel("Due Date").fill(localDate(options.due));
    await adding.getByLabel("Due Hour").selectOption({ label: "12 AM" });
  }
  await adding.getByRole("button", { name: "Save" }).click();
  await expect(adding).toBeHidden();
  await expect(dialog.getByRole("listitem").filter({ hasText: text })).toBeVisible();
  await dialog.getByRole("button", { name: "Exit" }).click();
  await expect(dialog).toBeHidden();
}

const tile = (page: Page, label: string) =>
  page.getByRole("list", { name: "Summary" }).getByRole("link").filter({ hasText: label });

test("Home groups open notes, marks them done in place and customizes what shows", async ({
  page,
}) => {
  await signIn(page);
  await expect(page.getByText("No accounts yet")).toBeVisible();
  await page.getByRole("link", { name: "Go to Accounts" }).click();
  await expect(page.getByRole("heading", { name: "Accounts", level: 1 })).toBeVisible();

  await addAccount(page, "Ash");
  await addNote(page, "Ash", "Late raid", { due: -1 });
  await addNote(page, "Ash", "Evolve soon", { due: 3, tag: "Trade" });
  await addNote(page, "Ash", "Power up Dragonite", { high: true, tag: "Power Up" });
  await addNote(page, "Ash", "Just a thought");

  await openTab(page, "Home");
  await expect(page.getByRole("heading", { name: "Home", level: 1 })).toBeVisible();
  await expect(tile(page, "Overdue")).toContainText("1");
  await expect(tile(page, "Due This Week")).toContainText("1");
  await expect(tile(page, "High Priority")).toContainText("1");
  await expect(tile(page, "Open Notes")).toContainText("4");
  // Ash was only just added, so its counts aren't stale yet.
  await expect(tile(page, "Stale Counts")).toContainText("0");
  await expect(page.getByText("Every account's counts changed in the last 14 days.")).toBeVisible();

  await expect(page.getByRole("list", { name: "Overdue notes" })).toContainText("Late raid");
  await expect(page.getByRole("list", { name: "Notes due soon" })).toContainText("Evolve soon");
  await expect(page.getByRole("list", { name: "High priority notes" })).toContainText(
    "Power up Dragonite",
  );
  await expect(page.getByRole("list", { name: "Trade notes" })).toContainText("Evolve soon");

  // Done from Home: it leaves every list.
  await page
    .getByRole("list", { name: "Overdue notes" })
    .getByRole("listitem")
    .filter({ hasText: "Late raid" })
    .getByLabel("Done")
    .check();
  await expect(tile(page, "Overdue")).toContainText("0");
  await expect(page.getByText("Late raid")).toHaveCount(0);

  // The tab chips change this visit only.
  await page.getByRole("button", { name: "Accounts", exact: true, pressed: true }).click();
  await expect(tile(page, "Open Notes")).toContainText("0");
  await page.getByRole("button", { name: "Reset" }).click();
  await expect(tile(page, "Open Notes")).toContainText("3");

  // Customize Home: hide High Priority and the Trade tag; it stays that way after a reload.
  await page.getByRole("button", { name: "Customize Home" }).click();
  const dialog = page.getByRole("dialog", { name: "Customize Home" });
  await dialog.getByLabel("High Priority").uncheck();
  await dialog.getByLabel("Trade", { exact: true }).uncheck();
  await dialog.getByRole("button", { name: "Exit" }).click();
  await expect(page.getByRole("heading", { name: "High Priority" })).toHaveCount(0);
  await expect(page.getByRole("list", { name: "Trade notes" })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { name: "By Tag" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "High Priority" })).toHaveCount(0);
  await expect(page.getByRole("list", { name: "Trade notes" })).toHaveCount(0);
  await expect(page.getByRole("list", { name: "Power Up notes" })).toBeVisible();
  // The hidden tag can still be shown for this visit.
  await page.getByLabel(/Show hidden tags/).check();
  await expect(page.getByRole("list", { name: "Trade notes" })).toBeVisible();

  // Fifteen days on, Ash's never-updated counts are stale.
  await page.clock.setFixedTime(Date.now() + 15 * 24 * 60 * 60 * 1000);
  await page.reload();
  await expect(tile(page, "Stale Counts")).toContainText("1");
  await expect(page.getByRole("list", { name: "Stale counts" })).toContainText(
    "Counts never updated",
  );

  // Filtered to one account: Stale Counts links to it on Accounts; the Home tab keeps the filter.
  await page.getByRole("list", { name: "Stale counts" }).getByRole("link", { name: "Ash" }).click();
  await expect(page).toHaveURL(/\/accounts\/[0-9a-f]{24}$/);
  await openTab(page, "Home");
  await expect(page).toHaveURL(/\/home\/[0-9a-f]{24}$/);
  await expect(page.getByText("Filtered to")).toBeVisible();
  await expect(tile(page, "Open Notes")).toContainText("3");

  // Nothing wider than the screen (phones included).
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test("Home sums up the trackers, links to them, and hides one", async ({ page }) => {
  await signIn(page);
  await page.getByRole("link", { name: "Go to Accounts" }).click();
  await addAccount(page, "Ash");
  await addAccount(page, "Misty");

  // Unown: neither account has a letter yet.
  await openTab(page, "Home");
  const unown = page.getByRole("list", { name: "Unown letters missing" });
  await expect(unown.getByRole("listitem")).toHaveCount(2);
  await expect(unown).toContainText("Missing 28 letters");

  // No main account yet: Lucky Friends lists accounts with no lucky friends at all.
  const lucky = page.getByRole("list", { name: "Not lucky friends" });
  await expect(lucky.getByRole("listitem")).toHaveCount(2);
  await expect(page.getByText("Mark a main account on Accounts")).toBeVisible();

  // Battle Parties: nothing made, so every type needs work.
  await expect(page.getByRole("list", { name: "Parties that need work" })).toContainText(
    "19 types need work",
  );
  // The Wishlist's default columns are all still needed by both accounts.
  await expect(page.getByRole("list", { name: "Pokémon still needed" })).toContainText(
    "2 accounts",
  );
  await expect(page.getByText("No medal counts to go on yet.")).toBeVisible();
  await expect(page.getByText("No Pokémon in gyms right now.")).toBeVisible();

  // A row links to that account on the tab.
  await unown.getByRole("link", { name: "Ash" }).click();
  await expect(page).toHaveURL(/\/unown\/[0-9a-f]{24}$/);

  // Customize Home hides a tracker section.
  await openTab(page, "Home");
  await page.getByRole("button", { name: "Customize Home" }).click();
  const dialog = page.getByRole("dialog", { name: "Customize Home" });
  await dialog.getByLabel("Gyms", { exact: true }).first().uncheck();
  await dialog.getByRole("button", { name: "Exit" }).click();
  await expect(page.getByRole("heading", { name: "Gyms", level: 2 })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Medals", level: 2 })).toBeVisible();
});
