import { expect, test, type Page } from "@playwright/test";
import { addNote } from "./notes";

// Account groups on dev:memory: made on the General tab, shown as boxes on the battle type pages.

async function signIn(page: Page, project: string) {
  await page.goto("/signin?next=%2Faccounts");
  await page
    .getByLabel("Dev Email")
    .fill(`groups-${project}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@example.test`);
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

/** The account's menu marks `group` as its current group. */
async function expectGroup(page: Page, account: string, group: string) {
  await page.getByRole("button", { name: `More for ${account}` }).click();
  await expect(page.getByRole("menuitem", { name: `${group} (current)` })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toBeHidden();
}

/** The accessible names of the battle page's top-level cards and group boxes, in order. */
const units = (page: Page) =>
  page
    .getByRole("list", { name: "Accounts", exact: true })
    .evaluate((list) => [...list.children].map((li) => li.getAttribute("aria-label") ?? ""));

test("group accounts, see and move them as a box, favorite and filter", async ({
  page,
}, testInfo) => {
  await signIn(page, testInfo.project.name);
  await addAccount(page, "Ash");
  await addAccount(page, "Brock");
  await addAccount(page, "Misty");

  // A new group from Ash's menu; Ash joins it.
  await page.getByRole("button", { name: "More for Ash" }).click();
  await page.getByRole("menuitem", { name: "New Group" }).click();
  const dialog = page.getByRole("dialog", { name: "New Group" });
  await dialog.getByLabel("Name").fill("Raid Team");
  await dialog.getByRole("button", { name: "Create Group" }).click();
  await expect(dialog).toBeHidden();
  await expectGroup(page, "Ash", "Raid Team");
  await page.getByRole("button", { name: "More for Brock" }).click();
  await page.getByRole("menuitem", { name: "Raid Team" }).click();
  await expectGroup(page, "Brock", "Raid Team");

  // Duplicate names are refused.
  await page.getByRole("button", { name: "Manage Groups" }).click();
  const manage = page.getByRole("dialog", { name: "Manage Groups" });
  await manage.getByLabel("New Group").fill("raid team");
  await manage.getByRole("button", { name: "Create Group" }).click();
  await expect(manage.getByText("A group with that name already exists")).toBeVisible();

  // Favorite it and tag it.
  await manage.getByRole("button", { name: "Favorite Raid Team" }).click();
  await expect(manage.getByRole("button", { name: "Favorite Raid Team" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await manage.getByLabel("Add a tag to Raid Team").fill("Raids");
  await page.keyboard.press("Enter");
  await expect(manage.getByRole("list", { name: "Raid Team tags" })).toContainText("Raids");
  await manage.getByRole("button", { name: "Exit" }).click();

  // On a battle type page, Ash and Brock share one box; Misty is on her own.
  await page.goto("/battle/fire");
  const box = page.getByRole("listitem", { name: "Raid Team group" });
  await expect(box.getByRole("listitem", { name: "Ash", exact: true })).toBeVisible();
  await expect(box.getByRole("listitem", { name: "Brock", exact: true })).toBeVisible();
  await expect.poll(() => units(page)).toEqual(["Raid Team group", "Misty"]);

  // Move the whole group after Misty with the keyboard, by its label.
  // Each card's party slots have their own drag area (and live region): use the one that speaks.
  const announcement = page
    .locator("[role=status][aria-live=assertive]")
    .filter({ hasText: "Raid Team" });
  await page.getByRole("button", { name: "Drag the Raid Team group" }).focus();
  await page.keyboard.press("Space");
  await expect(announcement).toContainText("Raid Team");
  await page.keyboard.press("ArrowDown");
  await expect(announcement).toHaveText("the Raid Team group moved to position 2 of 2.");
  await page.keyboard.press("Space");
  await expect(announcement).toHaveText("Dropped the Raid Team group at position 2 of 2.");
  await expect.poll(() => units(page)).toEqual(["Misty", "Raid Team group"]);
  await page.reload();
  await expect.poll(() => units(page)).toEqual(["Misty", "Raid Team group"]);

  // Favorites Only hides Misty, who's in no group.
  await page.getByRole("button", { name: "Favorites Only" }).click();
  await expect(page.getByRole("listitem", { name: "Misty", exact: true })).toBeHidden();
  await expect(box).toBeVisible();
  // There's no group tag dropdown: the search finds a group's accounts by its tags instead.
  await expect(page.getByLabel("Group Tag")).toHaveCount(0);
  await page.goto("/accounts");
  const table = page.getByRole("table");
  await expect(table.getByText("Misty", { exact: true })).toBeVisible();
  await page.getByRole("combobox", { name: "Search" }).fill("raids");
  await expect(table.getByText("Misty", { exact: true })).toHaveCount(0);
  await expect(table.getByText("Ash", { exact: true })).toBeVisible();
  await expect(table.getByText("Brock", { exact: true })).toBeVisible();
});

/** The General table's boxes and single accounts, in order ("Raid Team group" or a name). */
const tableUnits = (page: Page) =>
  page
    .locator("table > tbody")
    .evaluateAll((bodies) =>
      bodies.map(
        (b) =>
          b.getAttribute("aria-label") ??
          b.querySelector("[aria-label^='Drag ']")?.getAttribute("aria-label")?.slice(5) ??
          "",
      ),
    );

test("add accounts straight into a new or existing group, with a note", async ({
  page,
}, testInfo) => {
  await signIn(page, testInfo.project.name);
  const open = async () => {
    await page.getByRole("button", { name: "Add Account" }).first().click();
    return page.getByRole("dialog", { name: "Add Account" });
  };

  // A new group named in the dialog, made with the account, plus a High note.
  let dialog = await open();
  await dialog.getByLabel("Name", { exact: true }).fill("Ash");
  await dialog.getByLabel("Group", { exact: true }).selectOption("__new__");
  // A blank name is caught before anything is saved.
  await dialog.getByRole("button", { name: "Add Account" }).click();
  await expect(dialog.getByText("Enter a name")).toBeVisible();
  await dialog.getByLabel("New Group Name").fill("Raid Team");
  // Two notes queued, one removed: only the other is created with the account.
  await addNote(page, dialog, "Save passes for Mewtwo", { high: true });
  await addNote(page, dialog, "Changed my mind");
  const queued = dialog.getByRole("list", { name: "Notes to Add" });
  await expect(queued.getByRole("listitem")).toHaveCount(2);
  await queued
    .getByRole("listitem")
    .filter({ hasText: "Changed my mind" })
    .getByRole("button", { name: "Remove Note" })
    .click();
  await expect(queued.getByRole("listitem")).toHaveCount(1);
  await expect(queued).toContainText("High priority");
  await dialog.getByRole("button", { name: "Add Account" }).click();
  await expect(dialog).toBeHidden();
  await expectGroup(page, "Ash", "Raid Team");
  await expect(page.getByRole("button", { name: "Notes for Ash (1 open)" })).toBeVisible();
  await expect(page.getByRole("list", { name: "Notes feed" })).toContainText(
    "Save passes for Mewtwo",
  );

  // The next account picks the group that now exists; the same name can't be made twice.
  dialog = await open();
  await dialog.getByLabel("Name", { exact: true }).fill("Brock");
  await dialog.getByLabel("Group", { exact: true }).selectOption("__new__");
  await dialog.getByLabel("New Group Name").fill("raid team");
  await dialog.getByRole("button", { name: "Add Account" }).click();
  await expect(dialog.getByText("A group with that name already exists")).toBeVisible();
  await dialog.getByLabel("Group", { exact: true }).selectOption({ label: "Raid Team" });
  await expect(dialog.getByLabel("New Group Name")).toBeHidden();
  await dialog.getByRole("button", { name: "Add Account" }).click();
  await expect(dialog).toBeHidden();
  await expectGroup(page, "Brock", "Raid Team");
  await expect(page.getByRole("button", { name: "Notes for Brock" })).toBeVisible();
});

test("tables box a group's rows and move the group as one item", async ({ page }, testInfo) => {
  await signIn(page, testInfo.project.name);
  const gql = async (query: string, variables: Record<string, unknown> = {}) => {
    const res = await page.request.post("/api/graphql", { data: { query, variables } });
    expect(res.ok()).toBe(true);
    return (await res.json()).data;
  };
  const ids: Record<string, string> = {};
  for (const name of ["Ash", "Misty", "Brock"]) {
    const data = await gql(
      `mutation ($name: String!) { createAccount(input: { name: $name }) { accounts { id name } } }`,
      { name },
    );
    for (const a of data.createAccount.accounts) ids[a.name] = a.id;
  }
  const { createGroup } = await gql(
    `mutation { createGroup(input: { name: "Raid Team" }) { groups { id name } } }`,
  );
  const groupId = createGroup.groups[0].id;
  for (const name of ["Ash", "Brock"]) {
    await gql(`mutation ($a: ID!, $g: ID) { setAccountGroup(accountId: $a, groupId: $g) { id } }`, {
      a: ids[name],
      g: groupId,
    });
  }
  await page.reload();

  // Ash's box, Misty, then Brock's own box (he's not next to Ash).
  await expect
    .poll(() => tableUnits(page))
    .toEqual(["Raid Team group", "Misty", "Raid Team group"]);

  // Brock moved up next to Ash joins Ash's box. Each step waits for what a screen reader
  // announces, so no key lands before the drag has caught up.
  const announcement = page.locator("[role=status][aria-live=assertive]");
  // The move's save: the next drag waits for it, as the rows re-render when it comes back.
  const moveSaved = () =>
    page.waitForResponse(
      (res) =>
        res.url().includes("/api/graphql") && !!res.request().postData()?.includes("moveAccounts"),
    );
  const brock = page.getByRole("button", { name: "Drag Brock" });
  await brock.focus();
  await page.keyboard.press("Space");
  await expect(brock).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("ArrowUp");
  await expect(announcement).toContainText("Brock moved to position");
  let saved = moveSaved();
  await page.keyboard.press("Space");
  await expect(announcement).toContainText("Dropped Brock");
  await saved;
  await expect.poll(() => tableUnits(page)).toEqual(["Raid Team group", "Misty"]);

  // The whole group is one item: one step down puts it after Misty, and saves.
  const group = page.getByRole("button", { name: "Drag the Raid Team group" });
  await group.focus();
  await page.keyboard.press("Space");
  await expect(group).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("ArrowDown");
  await expect(announcement).toHaveText("the Raid Team group moved to position 2 of 2.");
  saved = moveSaved();
  await page.keyboard.press("Space");
  await expect(announcement).toHaveText("Dropped the Raid Team group at position 2 of 2.");
  await saved;
  await expect.poll(() => tableUnits(page)).toEqual(["Misty", "Raid Team group"]);
  await page.reload();
  await expect.poll(() => tableUnits(page)).toEqual(["Misty", "Raid Team group"]);
});
