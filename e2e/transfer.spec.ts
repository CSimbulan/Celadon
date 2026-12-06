import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { addNote } from "./notes";

// Export Accounts and Import Accounts on General, on dev:memory: one dev user exports, another
// imports the file. (Named "transfer" so an "accounts" filter doesn't also pick it.)

async function signIn(page: Page, who: string) {
  await page.goto("/signin?next=%2Faccounts");
  await page
    .getByLabel("Dev Email")
    .fill(`${who}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@example.test`);
  await page.getByRole("button", { name: "Sign In (Dev)" }).click();
  await expect(page.getByRole("heading", { name: "Accounts", level: 1 })).toBeVisible();
}

async function addAccount(page: Page, name: string) {
  await page.getByRole("button", { name: "Add Account" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Add Account" });
  await dialog.getByLabel("Name").fill(name);
  await addNote(page, dialog, `${name}'s note`);
  await dialog.getByRole("button", { name: "Add Account" }).click();
  await expect(dialog).toBeHidden();
}

test("export accounts to a file and import them into another login", async ({ page }) => {
  await signIn(page, "exporter");
  await addAccount(page, "Ash");
  await addAccount(page, "Brock");

  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export Accounts" }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toMatch(
    /^exporter-[\w-]+_account_data_\d{4}-\d\d-\d\d\.json$/,
  );
  const path = await download.path();
  const file = JSON.parse(await readFile(path, "utf8"));
  expect(file.accounts.map((a: { name: string }) => a.name)).toEqual(["Ash", "Brock"]);

  // Another login, with a Brock of its own.
  await page.context().clearCookies();
  await signIn(page, "importer");
  await addAccount(page, "brock");

  await page.getByRole("button", { name: "Import Accounts" }).click();
  const dialog = page.getByRole("dialog", { name: "Import Accounts" });
  await dialog.getByLabel("Export File").setInputFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from('{"hello": "world"}'),
  });
  await expect(dialog.getByText("This isn't a Celadon account export")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Import", exact: true })).toBeDisabled();

  await dialog.getByLabel("Export File").setInputFiles(path);
  await expect(dialog.getByText("Adds 1 account:")).toBeVisible();
  await expect(dialog.getByText("Skips 1 you already have:")).toBeVisible();
  await dialog.getByRole("button", { name: "Import", exact: true }).click();
  await expect(dialog.getByText("Imported 1 account.")).toBeVisible();
  await dialog.getByRole("button", { name: "Exit" }).click();

  // Ash is in the table, with the note.
  await expect(page.getByRole("button", { name: /^Notes for Ash/ })).toBeVisible();
  await expect(
    page.getByRole("list", { name: "Notes feed" }).getByText("Ash's note"),
  ).toBeVisible();
});
