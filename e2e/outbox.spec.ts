import { expect, test } from "@playwright/test";

// The Outbox (stored as Trade Fodder): a list grouped by account, or account cards; the same on
// desktop and phones.

test("add, combine, change, filter and delete Outbox Pokémon, and add an Outbox note", async ({
  page,
}, testInfo) => {
  await page.goto("/signin?next=%2Foutbox");
  await page
    .getByLabel("Dev Email")
    // The project name too: desktop and phone can start in the same millisecond.
    .fill(`outbox-${testInfo.project.name}-${Date.now()}@example.test`);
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
  await expect(page.getByText("0 Pokémon to send")).toBeVisible();

  const dialog = page.getByRole("dialog", { name: "Add Pokémon to Outbox" });
  async function addPokemon(account: string, search: string, option: RegExp, tags: string[]) {
    await page.getByRole("button", { name: "Add Pokémon", exact: true }).click();
    await dialog.getByLabel("Account").selectOption({ label: account });
    await dialog.getByRole("combobox", { name: "Pokémon" }).fill(search);
    await dialog.getByRole("option", { name: option }).click();
    for (const tag of tags) await dialog.getByRole("button", { name: tag, exact: true }).click();
  }

  // A shiny Mewtwo for Ash, with a note.
  await addPokemon("Ash", "mewtwo", /^Mewtwo/, ["Shiny"]);
  await dialog.getByLabel("Note").fill("Hundo");
  await dialog.getByRole("button", { name: "Add", exact: true }).click();
  await expect(dialog).toBeHidden();
  const ash = page.getByRole("region", { name: "Ash" });
  await expect(ash.getByRole("button", { name: "Edit Shiny Mewtwo (1)" })).toHaveAttribute(
    "title",
    "Shiny Mewtwo: Hundo",
  );

  // Shadow isn't offered: shadow Pokémon can't be traded.
  await page.getByRole("button", { name: "Add Pokémon", exact: true }).click();
  await expect(dialog.getByRole("button", { name: "Shadow" })).toHaveCount(0);
  await dialog.getByRole("button", { name: "Cancel" }).click();

  // Two more of the same add to it, after saying so.
  await addPokemon("Ash", "mewtwo", /^Mewtwo/, ["Shiny"]);
  await expect(dialog.getByText("Ash already has 1 Shiny Mewtwo.")).toBeVisible();
  await dialog.getByLabel("Quantity").fill("2");
  await dialog.getByRole("button", { name: "Add", exact: true }).click();
  await expect(ash.getByRole("button", { name: "Edit Shiny Mewtwo (3)" })).toBeVisible();
  await expect(ash).toContainText("3 Pokémon");

  // A lucky Eevee for Misty; its quantity changes in its editor.
  await addPokemon("Misty", "eevee", /^Eevee/, ["Lucky"]);
  await dialog.getByRole("button", { name: "Add", exact: true }).click();
  const misty = page.getByRole("region", { name: "Misty" });
  await misty.getByRole("button", { name: "Edit Lucky Eevee (1)" }).click();
  const editEevee = page.getByRole("dialog", { name: "Edit Lucky Eevee" });
  await editEevee.getByLabel("Quantity").fill("2");
  await editEevee.getByRole("button", { name: "Save" }).click();
  await expect(misty.getByRole("button", { name: "Edit Lucky Eevee (2)" })).toBeVisible();
  await expect(page.getByText("5 Pokémon to send")).toBeVisible();

  // Saved.
  await page.reload();
  await expect(page.getByText("5 Pokémon to send")).toBeVisible();

  // Filters.
  await page.getByLabel("Pokémon Tag", { exact: true }).selectOption({ label: "Lucky" });
  await expect(page.getByText("2 matching Pokémon")).toBeVisible();
  await expect(page.getByRole("region", { name: "Ash" })).toHaveCount(0);
  await page.getByLabel("Pokémon Tag", { exact: true }).selectOption({ label: "All tags" });
  await page.getByLabel("Search", { exact: true }).fill("hundo");
  await expect(page.getByText("3 matching Pokémon")).toBeVisible();
  await page.getByLabel("Search", { exact: true }).fill("");

  // X removes a Pokémon; Undo puts it back.
  await misty.getByRole("button", { name: "Remove Lucky Eevee from Misty" }).click();
  await expect(misty.getByRole("button", { name: /^Edit Lucky Eevee/ })).toHaveCount(0);
  await expect(page.getByText("Removed Lucky Eevee ×2 from Misty.")).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(misty.getByRole("button", { name: "Edit Lucky Eevee (2)" })).toBeVisible();
  await page.reload();
  await expect(misty.getByRole("button", { name: "Edit Lucky Eevee (2)" })).toBeVisible();

  // Edit the Eevee's tags; Delete in its editor removes it too.
  await misty.getByRole("button", { name: "Edit Lucky Eevee (2)" }).click();
  await editEevee.getByRole("button", { name: "Background" }).click();
  await editEevee.getByRole("button", { name: "Save" }).click();
  await expect(editEevee).toBeHidden();
  await misty.getByRole("button", { name: "Edit Lucky Eevee (Background) (2)" }).click();
  await page
    .getByRole("dialog", { name: "Edit Lucky Eevee (Background)" })
    .getByRole("button", { name: "Delete" })
    .click();
  await expect(page.getByText("Removed Lucky Eevee (Background) ×2 from Misty.")).toBeVisible();
  await expect(misty).toContainText("0 Pokémon");
  await expect(page.getByText("3 Pokémon to send")).toBeVisible();

  // An Outbox note shows in the General tab's feed, linked back here.
  await misty.getByRole("button", { name: "Outbox notes for Misty" }).click();
  const notes = page.getByRole("dialog", { name: "Misty Notes · Outbox" });
  await notes.getByLabel("New Note").fill("Find more lucky Eevees");
  await notes.getByRole("button", { name: "Add Note" }).click();
  await expect(notes.getByRole("listitem")).toHaveCount(1);
  await notes.getByRole("button", { name: "Exit" }).click();

  await page.getByRole("link", { name: "General" }).click();
  const feed = page.getByRole("list", { name: "Notes feed" });
  await expect(feed.getByRole("listitem")).toHaveText([/Misty.*Outbox.*lucky Eevees/]);
  await feed.getByRole("link", { name: "Outbox" }).click();
  await expect(page).toHaveURL(/\/outbox$/);
});

test("the old address, + on an account and the Cards view", async ({ page }, testInfo) => {
  // /trade was the page's address before it was renamed.
  await page.goto("/signin?next=%2Ftrade");
  await page
    .getByLabel("Dev Email")
    .fill(`outbox-cards-${testInfo.project.name}-${Date.now()}@example.test`);
  await page.getByRole("button", { name: "Sign In (Dev)" }).click();
  await expect(page).toHaveURL(/\/outbox$/);
  await expect(page.getByRole("heading", { name: "Outbox" })).toBeVisible();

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

  // + on Misty's block adds to Misty.
  await page.getByRole("button", { name: "Add Pokémon to Misty" }).click();
  const dialog = page.getByRole("dialog", { name: "Add Pokémon to Outbox" });
  await expect(dialog.getByLabel("Account").locator("option:checked")).toHaveText("Misty");
  await dialog.getByRole("combobox", { name: "Pokémon" }).fill("eevee");
  await dialog.getByRole("option", { name: /^Eevee/ }).click();
  await dialog.getByLabel("Quantity").fill("2");
  await dialog.getByRole("button", { name: "Add", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(
    page.getByRole("region", { name: "Misty" }).getByRole("button", { name: "Edit Eevee (2)" }),
  ).toBeVisible();

  // Cards: one card per account, each Pokémon a tile with its quantity.
  await page.getByRole("button", { name: "Cards" }).click();
  const tile = page.getByRole("button", { name: "Edit Eevee (2)" });
  await expect(tile).toBeVisible();
  await expect(page.getByRole("listitem", { name: "Misty" })).toContainText("×2");
  await expect(page.getByRole("button", { name: "Add Pokémon to Ash" })).toBeVisible();

  // The view is remembered on this device.
  await page.reload();
  await expect(page.getByRole("button", { name: "Cards" })).toHaveAttribute("aria-pressed", "true");

  // X on a tile removes it.
  await page.getByRole("button", { name: "Remove Eevee from Misty" }).click();
  await expect(tile).toHaveCount(0);
  await expect(page.getByText("Removed Eevee ×2 from Misty.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Add Pokémon to Misty" })).toBeVisible();
});
