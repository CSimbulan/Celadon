import { expect, test, type Page } from "@playwright/test";

// Note tags (the Tags page), due dates and moving a note to another tab, on dev:memory. Each test
// signs in as a fresh dev user, who starts with the default tags.

async function signIn(page: Page) {
  await page.goto("/signin?next=%2Faccounts");
  await page
    .getByLabel("Dev Email")
    .fill(`trainer-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@example.test`);
  await page.getByRole("button", { name: "Sign In (Dev)" }).click();
  await expect(page.getByRole("heading", { name: "General" })).toBeVisible();
}

async function addAccount(page: Page, name: string) {
  await page.getByRole("button", { name: "Add Account" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Add Account" });
  await dialog.getByLabel("Name").fill(name);
  await dialog.getByRole("button", { name: "Add Account" }).click();
  await expect(dialog).toBeHidden();
}

test("make a tag, put tags and a due date on a note, move it, filter and delete", async ({
  page,
}) => {
  await signIn(page);
  await addAccount(page, "Ash");

  // The Tags page, from the avatar menu: the default tags are there.
  await page.getByRole("button", { name: "Account Menu" }).click();
  await page.getByRole("menuitem", { name: "Tags" }).click();
  await expect(page.getByRole("heading", { name: "Tags" })).toBeVisible();
  const tags = page.getByRole("list", { name: "Tags" });
  await expect(tags.getByRole("listitem")).toHaveCount(10);

  // A new tag, its color typed as hex; the same name again is refused.
  await page.getByRole("button", { name: "New Tag" }).click();
  let editor = page.getByRole("form", { name: "New Tag" });
  await editor.getByLabel("Name").fill("Raid");
  await editor.getByLabel("Hex").fill("#FDE047");
  await editor.getByRole("button", { name: "Save" }).click();
  await expect(editor).toBeHidden();
  await expect(tags.getByRole("listitem").last()).toContainText("Raid");
  await expect(tags.getByRole("listitem").last()).toContainText("#fde047");

  await page.getByRole("button", { name: "New Tag" }).click();
  editor = page.getByRole("form", { name: "New Tag" });
  await editor.getByLabel("Name").fill("raid");
  await editor.getByRole("button", { name: "Save" }).click();
  await expect(editor.getByText('You already have a tag called "raid"')).toBeVisible();
  await editor.getByRole("button", { name: "Cancel" }).click();

  // Rename it and move the hue bar with the keyboard.
  await page.getByRole("button", { name: "Edit Raid" }).click();
  editor = page.getByRole("form", { name: "Edit Raid" });
  await editor.getByLabel("Name").fill("Raids");
  await editor.getByLabel("Hue").focus();
  await page.keyboard.press("ArrowRight");
  await expect(editor.getByLabel("Hex")).not.toHaveValue("#fde047");
  await editor.getByRole("button", { name: "Save" }).click();
  await expect(tags.getByRole("listitem").last()).toContainText("Raids");

  // A note with two tags and a due date.
  await page.goto("/accounts");
  await page.getByRole("button", { name: "Notes for Ash" }).click();
  const dialog = page.getByRole("dialog", { name: "Ash Notes · General" });
  await dialog.getByLabel("New Note").fill("Raid with the group");
  await dialog.getByLabel("Tags").click();
  // The open tag list (the feed's Filter by tag has the same names).
  const tagList = page.getByRole("listbox", { name: "Tags" });
  await tagList.getByRole("option", { name: "Raids" }).click();
  await tagList.getByRole("option", { name: "Trade", exact: true }).click();
  await page.keyboard.press("Escape");
  await dialog.getByLabel("Due Date").fill("2030-08-08");
  await dialog.getByLabel("Due Hour").selectOption({ label: "7 PM" });
  await dialog.getByRole("button", { name: "Add Note" }).click();
  const note = dialog.getByRole("listitem").filter({ hasText: "Raid with the group" });
  await expect(note).toContainText("Finish by: Aug 8, 2030 7:00 PM");
  await expect(note.getByRole("button", { name: "Tags" })).toHaveText("TradeRaids");

  // Move it to the Medals tab: it leaves this General dialog, and the feed links to Medals.
  await note.getByRole("button", { name: "Note actions" }).click();
  await page.getByRole("menuitem", { name: "Edit" }).click();
  await note.getByLabel("Tab").selectOption({ label: "Medals" });
  await note.getByRole("button", { name: "Save" }).click();
  await expect(dialog.getByText("No notes on this tab yet.")).toBeVisible();
  await dialog.getByRole("button", { name: "Exit" }).click();
  const feed = page.getByRole("list", { name: "Notes feed" });
  await expect(feed.getByRole("listitem")).toHaveCount(1);
  await expect(feed.getByRole("listitem")).toContainText("Medals");

  // Filter the feed by tag.
  await page.getByLabel("Filter by tag").selectOption({ label: "Raids" });
  await expect(feed.getByRole("listitem")).toHaveCount(1);
  await page.getByLabel("Filter by tag").selectOption({ label: "Medal" });
  await expect(page.getByText("No notes match these filters.")).toBeVisible();

  // Deleting the tag takes it off the note.
  await page.goto("/tags");
  await page.getByRole("button", { name: "Delete Raids" }).click();
  await page
    .getByRole("dialog", { name: "Delete Tag?" })
    .getByRole("button", { name: "Delete" })
    .click();
  await expect(tags.getByRole("listitem")).toHaveCount(10);
  await page.goto("/accounts");
  await expect(
    page.getByRole("list", { name: "Notes feed" }).getByRole("button", { name: "Tags" }),
  ).toHaveText("Trade");
});
