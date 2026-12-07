import { expect, test, type Locator, type Page } from "@playwright/test";

// The Wishlist: default columns, boxes cycling through the four states, Edit Columns (drag order,
// editing a column, column tags), dragging columns in the table, pages and the Cards view; the
// same on desktop and phones.

/**
 * Moves a drag handle one place by keyboard: Space picks it up, `key` moves it, Space drops it.
 * The arrow waits for the first "moved to" announcement (the handle over its own place), as a key
 * pressed before the drag has measured where things can go is ignored.
 */
async function keyboardMove(page: Page, handle: Locator, name: string, key: string, moved: string) {
  await handle.focus();
  await handle.press("Space");
  await expect(page.getByText(`${name} moved to`)).toBeAttached();
  await page.keyboard.press(key);
  await expect(page.getByText(moved)).toBeAttached();
  await page.keyboard.press("Space");
}

const DEFAULTS = ["Zacian", "Zamazenta", "Necrozma", "Kyurem", "Rayquaza", "Kyogre", "Groudon"];

test("mark Wishlist boxes, edit the columns and see what each account needs", async ({
  page,
}, testInfo) => {
  await page.goto("/signin?next=%2Fwishlist");
  await page
    .getByLabel("Dev Email")
    // Desktop and phone (or repeats) can start in the same millisecond: keep each user apart.
    .fill(
      `wishlist-${testInfo.project.name}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@example.test`,
    );
  await page.getByRole("button", { name: "Sign In (Dev)" }).click();
  await expect(page.getByText("Add an account first")).toBeVisible();

  for (const name of ["Ash", "Misty"]) {
    const res = await page.request.post("/api/graphql", {
      data: {
        query: `mutation ($name: String!) { createAccount(input: { name: $name }) { id } }`,
        variables: { name },
      },
    });
    expect(res.ok()).toBe(true);
  }
  await page.reload();

  // The default columns, one box each.
  const table = page.getByRole("table");
  for (const name of DEFAULTS)
    await expect(table.getByRole("columnheader", { name, exact: true })).toBeVisible();

  // A click moves a box on: Needs → Has → Replace → Not Needed → Needs.
  const box = (label: string) => page.getByRole("button", { name: new RegExp(`^${label}: `) });
  // A box shows its new state at once, before the save comes back: wait for the save, so a
  // reload can't beat it and two quick clicks reach the server in order.
  const clickBox = async (label: string) => {
    const saved = page.waitForResponse(
      (res) =>
        res.url().includes("/api/graphql") &&
        !!res.request().postData()?.includes("SetWishlistSlot"),
    );
    await box(label).click();
    expect((await saved).ok()).toBe(true);
  };
  const zacian = box("Zacian for Ash");
  await expect(zacian).toHaveAccessibleName("Zacian for Ash: Needs");
  for (const state of ["Has", "Replace", "Not Needed", "Needs", "Has"]) {
    await clickBox("Zacian for Ash");
    await expect(zacian).toHaveAccessibleName(`Zacian for Ash: ${state}`);
  }
  await clickBox("Kyurem for Ash");
  await clickBox("Kyurem for Ash");
  await expect(box("Kyurem for Ash")).toHaveAccessibleName("Kyurem for Ash: Replace");

  // Saved.
  await page.reload();
  await expect(box("Zacian for Ash")).toHaveAccessibleName("Zacian for Ash: Has");
  await expect(box("Kyurem for Ash")).toHaveAccessibleName("Kyurem for Ash: Replace");

  // Edit Columns: add Shiny Rayquaza with 3 boxes, drag it up one, delete Kyogre.
  await page.getByRole("button", { name: "Edit Columns" }).click();
  const dialog = page.getByRole("dialog", { name: "Edit Columns" });
  await dialog.getByRole("combobox", { name: "Pokémon" }).fill("rayquaza");
  await dialog.getByRole("option", { name: /^Rayquaza/ }).click();
  await expect(dialog.getByText("Rayquaza is already a column.")).toBeVisible();
  await dialog.getByRole("button", { name: "Shiny", exact: true }).click();
  await dialog.getByLabel("Count", { exact: true }).selectOption("3");
  await dialog.getByRole("button", { name: "Add", exact: true }).click();
  const columns = dialog.getByRole("list", { name: "Columns" }).getByRole("listitem");
  await expect(columns.last()).toHaveAccessibleName("Shiny Rayquaza");

  const reordered = () =>
    page.waitForResponse(
      (res) =>
        res.url().includes("/api/graphql") &&
        !!res.request().postData()?.includes("ReorderWishlistColumns"),
    );
  // By keyboard: Space picks it up, an arrow moves it, Space drops it.
  let saved = reordered();
  const grip = dialog.getByRole("button", { name: "Drag Shiny Rayquaza" });
  await keyboardMove(
    page,
    grip,
    "Shiny Rayquaza",
    "ArrowUp",
    "Shiny Rayquaza moved to position 7 of 8.",
  );
  expect((await saved).ok()).toBe(true);
  await expect(columns.nth(DEFAULTS.length - 1)).toHaveAccessibleName("Shiny Rayquaza");

  // Edit a column: its own name, a note and a new column tag.
  await dialog.getByRole("button", { name: "New Tag" }).click();
  const newTag = dialog.getByRole("form", { name: "New Tag" });
  await newTag.getByRole("textbox", { name: "Name" }).fill("Swords");
  await newTag.getByRole("button", { name: "Save" }).click();
  await expect(dialog.getByRole("list", { name: "Column Tags" }).getByText("Swords")).toBeVisible();
  await dialog.getByRole("button", { name: "Edit Zamazenta" }).click();
  const edit = dialog.getByRole("form", { name: "Edit Zamazenta" });
  await edit.getByRole("textbox", { name: "Name" }).fill("Shield Dog");
  await edit.getByRole("textbox", { name: "Note" }).fill("For Misty");
  await edit.getByRole("button", { name: "Column Tags" }).click();
  await page.getByRole("option", { name: "Swords" }).click();
  await page.keyboard.press("Escape"); // closes only the list
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(dialog.getByRole("listitem", { name: "Shield Dog" })).toBeVisible();

  await dialog.getByRole("button", { name: "Delete Kyogre" }).click();
  await page
    .getByRole("dialog", { name: "Delete Kyogre?" })
    .getByRole("button", {
      name: "Delete",
    })
    .click();
  await expect(dialog.getByRole("listitem", { name: "Kyogre" })).toHaveCount(0);
  await dialog.getByRole("button", { name: "Exit" }).click();

  await expect(table.getByRole("columnheader", { name: "Kyogre" })).toHaveCount(0);
  await expect(table.getByRole("columnheader", { name: "Shield Dog" })).toHaveAttribute(
    "title",
    "Shield Dog: For Misty",
  );

  // Columns drag by their headers in the table too: Groudon one place left.
  const headers = table.getByRole("columnheader");
  await expect(headers.nth(DEFAULTS.length)).toHaveAccessibleName("Groudon");
  saved = reordered();
  const groudon = table.getByRole("button", { name: "Drag Groudon" });
  await keyboardMove(page, groudon, "Groudon", "ArrowLeft", "Groudon moved to column 6 of 7.");
  expect((await saved).ok()).toBe(true);
  await expect(headers.nth(DEFAULTS.length - 1)).toHaveAccessibleName("Groudon");
  await clickBox("Shiny Rayquaza 2 of 3 for Misty");
  await expect(box("Shiny Rayquaza 2 of 3 for Misty")).toHaveAccessibleName(
    "Shiny Rayquaza 2 of 3 for Misty: Has",
  );

  // Search: Pokémon text and tags pick the columns, account chips the rows.
  const search = page.getByRole("combobox", { name: "Search" });
  await search.fill("zac");
  await search.press("Enter");
  await expect(table.getByRole("columnheader", { name: "Zacian", exact: true })).toBeVisible();
  await expect(table.getByRole("columnheader", { name: "Shield Dog" })).toHaveCount(0);
  await search.fill("ash");
  await page.getByRole("option", { name: /^Ash/ }).click();
  await expect(box("Zacian for Ash")).toBeVisible();
  await expect(box("Zacian for Misty")).toHaveCount(0);
  await page.getByRole("button", { name: "Clear Search" }).click();
  await search.fill("shin");
  await page.getByRole("option", { name: /^Shiny/ }).click();
  await expect(table.getByRole("columnheader")).toHaveCount(3); // Account, Shiny Rayquaza, Needed
  await expect(box("Shiny Rayquaza 2 of 3 for Misty")).toBeVisible();
  await page.getByRole("button", { name: "Clear Search" }).click();
  await expect(table.getByRole("columnheader", { name: "Shield Dog" })).toBeVisible();

  // A page of its own: the Swords column tag and Zacian, in an order of its own.
  await page.getByRole("button", { name: /^Page/ }).click();
  await page.getByRole("menuitem", { name: "New Page" }).click();
  const pageDialog = page.getByRole("dialog", { name: "New Page" });
  await pageDialog.getByRole("textbox", { name: "Name" }).fill("Heroes");
  const filter = pageDialog.getByRole("combobox", { name: "Show Columns With" });
  await filter.fill("swo");
  await page.getByRole("option", { name: /^Swords/ }).click();
  await filter.fill("zacian");
  await page.getByRole("option", { name: /^Zacian.*Column$/ }).click();
  await expect(pageDialog.getByText("2 of 7 columns")).toBeVisible();
  await pageDialog.getByRole("button", { name: "Create Page" }).click();
  await expect(page).toHaveURL(/\/wishlist\/pages\/[0-9a-f]{24}$/);
  await expect(page.getByRole("heading", { name: "Wishlist: Heroes" })).toBeVisible();
  await expect(headers).toHaveCount(4); // Account, Zacian, Shield Dog, Needed
  saved = reordered();
  const zacianHeader = table.getByRole("button", { name: "Drag Zacian" });
  await keyboardMove(page, zacianHeader, "Zacian", "ArrowRight", "Zacian moved to column 2 of 2.");
  expect((await saved).ok()).toBe(true);
  await expect(headers.nth(1)).toHaveAccessibleName("Shield Dog");
  // All Columns keeps its own order.
  await page.getByRole("button", { name: /^Page/ }).click();
  await page.getByRole("menuitem", { name: "All Columns" }).click();
  await expect(page).toHaveURL(/\/wishlist$/);
  await expect(headers.nth(1)).toHaveAccessibleName("Zacian");

  // Cards: only what each account still needs (Ash has Zacian; Kyurem is to be replaced).
  await page.getByRole("button", { name: "Cards" }).click();
  const ash = page.getByRole("list", { name: "Ash's Wishlist" });
  await expect(ash.getByText("Zacian", { exact: true })).toHaveCount(0);
  await expect(ash.getByText("Kyurem", { exact: true })).toBeVisible();
  await expect(ash.getByText("1 to replace")).toBeVisible();
  await page.getByLabel("Show finished Pokémon too").check();
  await expect(ash.getByText("Zacian", { exact: true })).toBeVisible();

  // The view is remembered.
  await page.reload();
  await expect(page.getByRole("button", { name: "Cards" })).toHaveAttribute("aria-pressed", "true");
});
