import { expect, test, type Page } from "@playwright/test";

// The side nav on dev:memory: groups and accounts beside every signed-in page (a drawer on phones).

async function signIn(page: Page, project: string) {
  await page.goto("/signin?next=%2Faccounts");
  await page
    .getByLabel("Dev Email")
    .fill(
      `sidenav-${project}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@example.test`,
    );
  await page.getByRole("button", { name: "Sign In (Dev)" }).click();
  await expect(page.getByRole("heading", { name: "General" })).toBeVisible();
}

async function addAccount(page: Page, name: string, group?: string) {
  await page.getByRole("button", { name: "Add Account" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Add Account" });
  await dialog.getByLabel("Name").fill(name);
  if (group) {
    await dialog.getByLabel("Group").selectOption({ label: "New Group" });
    await dialog.getByLabel("New Group Name").fill(group);
  }
  await dialog.getByRole("button", { name: "Add Account" }).click();
  await expect(dialog).toBeHidden();
}

const nav = (page: Page) => page.getByRole("complementary", { name: "Groups and Accounts" });

test("docked side nav lists groups and accounts, collapses and remembers it", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name === "phone", "Docked on wide screens only");
  await signIn(page, testInfo.project.name);
  const side = nav(page);
  await expect(side).toBeVisible();
  await expect(side.getByRole("region", { name: "Accounts" })).toContainText("None yet.");

  await addAccount(page, "Ash", "Raid Team");
  await addAccount(page, "Brock");
  const accounts = side.getByRole("region", { name: "Accounts" });
  const groups = side.getByRole("region", { name: "Groups" });
  await expect(accounts.getByRole("listitem")).toHaveText(["Ash", "Brock"]);
  await expect(groups.getByRole("listitem")).toHaveText(["Raid Team"]);
  await expect(accounts.getByRole("img").first()).toHaveAttribute(
    "alt",
    /Mystic|Valor|Instinct|No Team/,
  );

  // Collapse Groups; it stays collapsed after a reload and on another page.
  await side.getByRole("button", { name: /Groups/ }).click();
  await expect(groups.getByRole("listitem")).toBeHidden();
  await page.goto("/outbox");
  await expect(nav(page).getByRole("button", { name: /Groups/ })).toHaveAttribute(
    "aria-expanded",
    "false",
  );
  await expect(
    nav(page).getByRole("region", { name: "Accounts" }).getByRole("listitem"),
  ).toHaveText(["Ash", "Brock"]);

  // Hide the whole nav; it stays hidden after a reload.
  await page.getByRole("button", { name: "Hide Side Menu" }).click();
  await expect(nav(page)).toBeHidden();
  await page.reload();
  await expect(page.getByRole("button", { name: "Show Side Menu" })).toBeVisible();
  await expect(nav(page)).toBeHidden();
  await page.getByRole("button", { name: "Show Side Menu" }).click();
  await expect(nav(page)).toBeVisible();
});

test("on phones the side nav is a drawer", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "phone", "Phones only");
  await signIn(page, testInfo.project.name);
  await addAccount(page, "Misty");
  await expect(nav(page)).toBeHidden();

  await page.getByRole("button", { name: "Show Side Menu" }).click();
  const drawer = page.getByRole("dialog", { name: "Groups and Accounts" });
  await expect(drawer.getByRole("region", { name: "Accounts" })).toContainText("Misty");
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();

  // No sideways scroll at phone width.
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test("side nav items filter the page to an account or group, across tabs", async ({
  page,
}, testInfo) => {
  const phone = testInfo.project.name === "phone";
  await signIn(page, testInfo.project.name);
  await addAccount(page, "Ash", "Raid Team");
  await addAccount(page, "Brock");
  await page.goto("/outbox");
  await expect(page.getByRole("region", { name: "Brock" })).toBeVisible();

  /** The side nav (the drawer on phones, opened first). */
  const side = async () => {
    if (!phone) return nav(page);
    await page.getByRole("button", { name: "Show Side Menu" }).click();
    return page.getByRole("dialog", { name: "Groups and Accounts" });
  };

  // An account: only its section, no Sort By or group filters, the search still there.
  await (await side()).getByRole("link", { name: /Ash$/ }).click();
  await expect(page).toHaveURL(/\/outbox\/[0-9a-f]{24}$/);
  const ashId = page.url().split("/").pop()!;
  await expect(page.getByRole("status").filter({ hasText: "Filtered to" })).toContainText("Ash");
  await expect(page.getByRole("region", { name: "Ash" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Brock" })).toHaveCount(0);
  await expect(page.getByLabel("Sort By")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Favorites Only" })).toHaveCount(0);
  await expect(page.getByRole("combobox", { name: "Search" })).toBeVisible();

  // The top tabs keep the filter.
  await page
    .getByRole("navigation", { name: "Dashboard" })
    .getByRole("link", { name: "Lucky", exact: true })
    .click();
  await expect(page).toHaveURL(new RegExp(`/lucky/${ashId}$`));

  // A group: its accounts, with Sort By.
  await (await side()).getByRole("link", { name: "Raid Team" }).click();
  await expect(page).toHaveURL(/\/lucky\/[0-9a-f]{24}$/);
  await expect(page).not.toHaveURL(new RegExp(ashId));
  await expect(page.getByLabel("Sort By")).toBeVisible();

  // Show All goes back to the whole page.
  await page.getByRole("link", { name: "Show All" }).click();
  await expect(page).toHaveURL(/\/lucky$/);

  // A deleted (or someone else's) id says so; a malformed one is a 404.
  await page.goto("/outbox/000000000000000000000000");
  await expect(page.getByText("This account or group isn't here any more.")).toBeVisible();
  await page.goto("/outbox/not-an-id");
  await expect(page.getByRole("heading", { name: "Page Not Found" })).toBeVisible();
});
