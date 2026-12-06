import { expect, test, type Page } from "@playwright/test";
import { addNote, openAddNote } from "./notes";

// Note tags (the Tags page), due dates and moving a note to another tab, on dev:memory. Each test
// signs in as a fresh dev user, who starts with the default tags.

async function signIn(page: Page) {
  await page.goto("/signin?next=%2Faccounts");
  await page
    .getByLabel("Dev Email")
    .fill(`trainer-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@example.test`);
  await page.getByRole("button", { name: "Sign In (Dev)" }).click();
  await expect(page.getByRole("heading", { name: "Accounts", level: 1 })).toBeVisible();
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
  const dialog = page.getByRole("dialog", { name: "Ash Notes · Accounts" });
  const adding = await openAddNote(page, dialog);
  // Nothing outside says Save is needed: the Notes dialog saves as you go.
  await expect(adding.getByText("right away")).toHaveCount(0);
  await adding.getByLabel("Note", { exact: true }).fill("Raid with the group");
  await adding.getByLabel("Tags").click();
  // The open tag list (the feed's Filter by tag has the same names).
  const tagList = page.getByRole("listbox", { name: "Tags" });
  await tagList.getByRole("option", { name: "Raids" }).click();
  await tagList.getByRole("option", { name: "Trade", exact: true }).click();
  await page.keyboard.press("Escape");
  await adding.getByLabel("Due Date").fill("2030-08-08");
  await adding.getByLabel("Due Hour").selectOption({ label: "7 PM" });
  await adding.getByRole("button", { name: "Save" }).click();
  await expect(adding).toBeHidden();
  const note = dialog.getByRole("listitem").filter({ hasText: "Raid with the group" });
  await expect(note).toContainText("Finish by: Aug 8, 2030 7:00 PM");
  await expect(note.getByRole("button", { name: "Tags" })).toHaveText("TradeRaids");

  // Move it to the Medals tab: General shows every tab's notes by default, so it stays, marked
  // Medals; with the switch off it leaves this dialog. The feed links to Medals.
  await note.getByRole("button", { name: "Note actions" }).click();
  await page.getByRole("menuitem", { name: "Edit" }).click();
  await note.getByLabel(/^Tab/).selectOption({ label: "Medals" });
  await note.getByRole("button", { name: "Save" }).click();
  await expect(note.getByRole("link", { name: "Medals" })).toBeVisible();
  await dialog.getByLabel("Show notes from every tab").uncheck();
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

test("other tabs show only their own notes at first; an unsaved note asks before it's lost", async ({
  page,
}) => {
  await signIn(page);
  await addAccount(page, "Misty");

  // A General note.
  await page.getByRole("button", { name: "Notes for Misty" }).click();
  let dialog = page.getByRole("dialog", { name: "Misty Notes · Accounts" });
  await addNote(page, dialog, "Walk the buddy");
  await expect(dialog.getByRole("listitem")).toHaveCount(1);

  // Typed but not saved: Escape closes Add Note and keeps it for next time.
  let adding = await openAddNote(page, dialog);
  await adding.getByLabel("Note", { exact: true }).fill("Half written");
  await page.keyboard.press("Escape");
  await expect(adding).toBeHidden();
  await expect(dialog.getByRole("button", { name: "Exit" })).toBeVisible();
  adding = await openAddNote(page, dialog);
  await expect(adding.getByLabel("Note", { exact: true })).toHaveValue("Half written");
  await adding.getByRole("button", { name: "Cancel" }).click();
  await expect(adding).toBeHidden();

  // Leaving the Notes dialog asks; Keep Editing keeps it, Discard throws it away.
  await dialog.getByRole("button", { name: "Exit" }).click();
  let discard = page.getByRole("dialog", { name: "Discard Changes?" });
  await discard.getByRole("button", { name: "Keep Editing" }).click();
  await expect(discard).toBeHidden();
  await page.keyboard.press("Escape");
  discard = page.getByRole("dialog", { name: "Discard Changes?" });
  await discard.getByRole("button", { name: "Discard" }).click();
  await expect(dialog).toBeHidden();

  // The Gyms dialog starts with this tab only; the switch shows the Accounts note too.
  await page.goto("/gyms");
  await page.getByRole("button", { name: /^Gyms notes for Misty/ }).click();
  dialog = page.getByRole("dialog", { name: "Misty Notes · Gyms" });
  await expect(dialog.getByText("No notes on this tab yet.")).toBeVisible();
  await dialog.getByLabel("Show notes from every tab").check();
  await expect(dialog.getByRole("listitem").filter({ hasText: "Walk the buddy" })).toContainText(
    "Accounts",
  );

  // An open edit with changes asks too; with nothing typed, Exit just closes.
  // (Its text is in a box while editing, so find it by position: it's the only note.)
  const note = dialog.getByRole("listitem").first();
  await note.getByRole("button", { name: "Note actions" }).click();
  await page.getByRole("menuitem", { name: "Edit" }).click();
  await note.getByLabel("Note text").fill("Walk the buddy twice");
  await dialog.getByRole("button", { name: "Exit" }).click();
  // (Headless UI's dialog wrapper has no size, so look for its button.)
  await page
    .getByRole("dialog", { name: "Discard Changes?" })
    .getByRole("button", { name: "Keep Editing" })
    .click();
  await note.getByRole("button", { name: "Save" }).click();
  await expect(note).toContainText("Walk the buddy twice");
  await dialog.getByRole("button", { name: "Exit" }).click();
  await expect(dialog).toBeHidden();
});
