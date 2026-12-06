import { expect, test } from "@playwright/test";

// The Wishlist: default columns, boxes cycling through the four states, Edit Columns and the
// Cards view; the same on desktop and phones.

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

  // Edit Columns: add Shiny Rayquaza with 3 boxes, move it left, delete Kyogre.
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

  await dialog.getByRole("button", { name: "Move Shiny Rayquaza Left" }).click();
  await expect(columns.nth(DEFAULTS.length - 1)).toHaveAccessibleName("Shiny Rayquaza");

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
  await clickBox("Shiny Rayquaza 2 of 3 for Misty");
  await expect(box("Shiny Rayquaza 2 of 3 for Misty")).toHaveAccessibleName(
    "Shiny Rayquaza 2 of 3 for Misty: Has",
  );

  // Search: Pokémon text and tags pick the columns, account chips the rows.
  const search = page.getByRole("combobox", { name: "Search" });
  await search.fill("zac");
  await search.press("Enter");
  await expect(table.getByRole("columnheader", { name: "Zacian", exact: true })).toBeVisible();
  await expect(table.getByRole("columnheader", { name: "Zamazenta" })).toHaveCount(0);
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
  await expect(table.getByRole("columnheader", { name: "Zamazenta" })).toBeVisible();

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
