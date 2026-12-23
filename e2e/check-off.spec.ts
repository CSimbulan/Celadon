import { expect, test, type Locator, type Page } from "@playwright/test";

// Checking one medal or raid boss off for many accounts from its column header: who's listed, who's
// left alone, Undo, and the unselected accounts being remembered. zz01 is a bulk account.

const gql = async (page: Page, query: string, variables: object = {}) => {
  const res = await page.request.post("/api/graphql", { data: { query, variables } });
  expect(res.ok()).toBe(true);
  const { data, errors } = await res.json();
  expect(errors).toBeUndefined();
  return data;
};

/** Signs in with Ash, Misty, Brock and the bulk account zz01, on `path`; gives their ids. */
async function signIn(page: Page, project: string, path: string) {
  await page.goto(`/signin?next=${encodeURIComponent(path)}`);
  await page.getByLabel("Dev Email").fill(`check-off-${project}-${Date.now()}@example.test`);
  await page.getByRole("button", { name: "Sign In (Dev)" }).click();
  await expect(page.getByText("Add an account first")).toBeVisible();
  const ids: Record<string, string> = {};
  for (const name of ["Ash", "Misty", "Brock", "zz01"]) {
    const data = await gql(
      page,
      `mutation ($input: AccountInput!) { createAccount(input: $input) { accounts { id name } } }`,
      { input: { name, bulk: name === "zz01" } },
    );
    const { accounts } = data.createAccount as { accounts: { id: string; name: string }[] };
    ids[name] = accounts.find((a) => a.name === name)!.id;
  }
  return ids;
}

/** An account's row in the dialog. (Its checkbox's own name starts with the team's emblem.) */
const rowOf = (dialog: Locator, account: string) =>
  dialog.getByRole("list", { name: "Accounts" }).getByRole("listitem").filter({ hasText: account });

test("check a raid boss off for many accounts, and undo it", async ({ page }, testInfo) => {
  await signIn(page, testInfo.project.name, "/tools/risingstar");
  await page.reload();
  const box = (account: string) =>
    page.getByRole("checkbox", { name: `Ho-Oh for ${account}`, exact: true });
  const dialog = page.getByRole("dialog", { name: "Check Off Ho-Oh" });
  const pick = (name: string) => rowOf(dialog, name).getByRole("checkbox");
  const open = () => page.getByRole("button", { name: "Check Off Ho-Oh", exact: true }).click();

  // Misty has it already; the hidden bulk account isn't listed.
  await box("Misty").click();
  await open();
  await expect(dialog.getByRole("checkbox")).toHaveCount(3);
  await expect(pick("Misty")).toBeDisabled();
  await expect(dialog.getByText("Already checked")).toBeVisible();
  await pick("Brock").uncheck();
  await dialog.getByRole("button", { name: "Check Off 1 Account" }).click();
  await expect(dialog).toBeHidden();
  await expect(box("Ash")).toBeChecked();
  await expect(box("Brock")).not.toBeChecked();

  // Undo unchecks only what was just checked.
  await expect(page.getByText("Checked off Ho-Oh for 1 account.")).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(box("Ash")).not.toBeChecked();
  await expect(box("Misty")).toBeChecked();

  // Brock is still unselected after a reload. Show bulk accounts adds the bulk one, selected.
  await page.reload();
  await page.getByRole("switch", { name: /Show bulk accounts/ }).check();
  await open();
  await expect(pick("Brock")).not.toBeChecked();
  await expect(dialog.getByText("Unselected last time")).toBeVisible();
  await expect(pick("zz01")).toBeChecked();
  await dialog.getByRole("button", { name: "Check Off 2 Accounts" }).click();
  await expect(dialog).toBeHidden();
  await page.reload();
  await expect(box("zz01")).toBeChecked();
  await expect(box("Ash")).toBeChecked();
  await expect(box("Brock")).not.toBeChecked();
});

test("check a medal off for many accounts without lowering any", async ({ page }, testInfo) => {
  const ids = await signIn(page, testInfo.project.name, "/medals");
  for (const [name, progress] of [
    ["Ash", 4210],
    ["Misty", 52_000],
  ] as const) {
    await gql(
      page,
      `mutation ($a: ID!, $p: Int!) { setMedalProgress(accountId: $a, medalKey: "JOGGER", progress: $p) { id } }`,
      { a: ids[name], p: progress },
    );
  }
  await page.reload();
  const cell = (account: string) =>
    page.getByRole("button", { name: `Jogger for ${account}`, exact: true });
  const dialog = page.getByRole("dialog", { name: "Check Off Jogger" });
  const pick = (name: string) => rowOf(dialog, name).getByRole("checkbox");
  const open = () => page.getByRole("button", { name: "Check Off Jogger", exact: true }).click();

  // Platinum is picked to start with. A lower rank leaves the ones already past it alone.
  await open();
  await expect(dialog.getByRole("button", { name: /^Platinum/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(dialog.getByRole("checkbox")).toHaveCount(3);
  await expect(pick("Misty")).toBeDisabled();
  await expect(pick("Ash")).toBeEnabled();
  await dialog.getByRole("button", { name: /^Silver/ }).click();
  await expect(dialog.getByText("Already Gold · 4,210")).toBeVisible();
  await expect(pick("Ash")).toBeDisabled();
  await dialog.getByRole("button", { name: /^Platinum/ }).click();
  await dialog.getByRole("button", { name: "Check Off 2 Accounts" }).click();
  await expect(dialog).toBeHidden();
  await expect(cell("Ash")).toContainText("Platinum");
  await expect(cell("Brock")).toContainText("Platinum");

  // Undo brings the count back.
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(cell("Ash")).toContainText("4,210");
  await expect(cell("Brock")).not.toContainText("Platinum");

  // Cancelling keeps the choice of accounts; the search box narrows the list.
  await open();
  await pick("Ash").uncheck();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await page.reload();
  await open();
  await expect(pick("Ash")).not.toBeChecked();
  await dialog.getByRole("button", { name: "Check Off 1 Account" }).click();
  await expect(cell("Brock")).toContainText("Platinum");
  await expect(cell("Ash")).toContainText("4,210");
  await page.getByRole("combobox", { name: "Search" }).fill("mis");
  await page
    .getByRole("listbox", { name: "Suggestions" })
    .getByRole("option", { name: /^Misty/ })
    .click();
  await expect(cell("Brock")).toHaveCount(0);
  await open();
  await expect(dialog.getByRole("checkbox")).toHaveCount(1);
  await expect(dialog.getByText("Every account shown already has it.")).toBeVisible();
});
