import { expect, type Locator, type Page } from "@playwright/test";

/** The Add Note dialog (it opens on top of the dialog its button is in). */
export const addNoteDialog = (page: Page) => page.getByRole("dialog", { name: "Add Note" });

/** Clicks Add Note in `scope` and returns the dialog it opens. */
export async function openAddNote(page: Page, scope: Locator) {
  await scope.getByRole("button", { name: "Add Note" }).click();
  const dialog = addNoteDialog(page);
  // (Headless UI's dialog wrapper has no size, so wait for its Note box.)
  await expect(dialog.getByLabel("Note", { exact: true })).toBeVisible();
  return dialog;
}

/** Writes a note through Add Note in `scope` and saves it. */
export async function addNote(
  page: Page,
  scope: Locator,
  text: string,
  options: { high?: boolean } = {},
) {
  const dialog = await openAddNote(page, scope);
  await dialog.getByLabel("Note", { exact: true }).fill(text);
  if (options.high) await dialog.getByLabel("High priority").check();
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
}
