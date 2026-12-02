import { expect, test } from "@playwright/test";

// Trade Fodder: one list grouped by account, the same on desktop and phones.

test("add, combine, change, filter and delete trade fodder, and add a Trade note", async ({
  page,
}, testInfo) => {
  await page.goto("/signin?next=%2Ftrade");
  await page
    .getByLabel("Dev Email")
    // The project name too: desktop and phone can start in the same millisecond.
    .fill(`trade-${testInfo.project.name}-${Date.now()}@example.test`);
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
  await expect(page.getByText("0 Pokémon to trade")).toBeVisible();

  const dialog = page.getByRole("dialog", { name: "Add Pokémon to Trade" });
  async function addPokemon(account: string, search: string, option: RegExp, tags: string[]) {
    await page.getByRole("button", { name: "Add Pokémon" }).click();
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
  const mewtwo = ash.getByRole("listitem", { name: "Shiny Mewtwo" });
  await expect(mewtwo).toContainText("Hundo");
  await expect(mewtwo).toContainText("Legendary");

  // Shadow isn't offered: shadow Pokémon can't be traded.
  await page.getByRole("button", { name: "Add Pokémon" }).click();
  await expect(dialog.getByRole("button", { name: "Shadow" })).toHaveCount(0);
  await dialog.getByRole("button", { name: "Cancel" }).click();

  // Two more of the same add to it, after saying so.
  await addPokemon("Ash", "mewtwo", /^Mewtwo/, ["Shiny"]);
  await expect(dialog.getByText("Ash already has 1 Shiny Mewtwo.")).toBeVisible();
  await dialog.getByLabel("Quantity").fill("2");
  await dialog.getByRole("button", { name: "Add", exact: true }).click();
  await expect(mewtwo.getByText("×3")).toBeVisible();

  // A lucky Eevee for Misty; +/− change it in place.
  await addPokemon("Misty", "eevee", /^Eevee/, ["Lucky"]);
  await dialog.getByRole("button", { name: "Add", exact: true }).click();
  const misty = page.getByRole("region", { name: "Misty" });
  await misty.getByRole("button", { name: "More Lucky Eevee" }).click();
  await misty.getByRole("button", { name: "More Lucky Eevee" }).click();
  await misty.getByRole("button", { name: "Fewer Lucky Eevee" }).click();
  await expect(misty.getByText("×2")).toBeVisible();
  await expect(page.getByText("5 Pokémon to trade")).toBeVisible();

  // Saved.
  await page.reload();
  await expect(page.getByText("5 Pokémon to trade")).toBeVisible();

  // Filters.
  await page.getByLabel("Pokémon Tag", { exact: true }).selectOption({ label: "Lucky" });
  await expect(page.getByText("2 matching Pokémon")).toBeVisible();
  await expect(page.getByRole("region", { name: "Ash" })).toHaveCount(0);
  await page.getByLabel("Pokémon Tag", { exact: true }).selectOption({ label: "All tags" });
  await page.getByLabel("Search", { exact: true }).fill("hundo");
  await expect(page.getByText("3 matching Pokémon")).toBeVisible();
  await page.getByLabel("Search", { exact: true }).fill("");

  // Edit the Eevee's tags; delete it.
  await misty.getByRole("button", { name: "Edit Lucky Eevee" }).click();
  const edit = page.getByRole("dialog", { name: "Edit Lucky Eevee" });
  await edit.getByRole("button", { name: "Background" }).click();
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(edit).toBeHidden();
  await misty.getByRole("button", { name: "Delete Lucky Eevee (Background)" }).click();
  await page
    .getByRole("dialog", { name: "Delete Lucky Eevee (Background)?" })
    .getByRole("button", { name: "Delete" })
    .click();
  await expect(misty.getByText("Nothing to trade yet.")).toBeVisible();

  // A Trade note shows in the General tab's feed, linked back here.
  await misty.getByRole("button", { name: "Trade notes for Misty" }).click();
  const notes = page.getByRole("dialog", { name: "Misty Notes · Trade Fodder" });
  await notes.getByLabel("New Note").fill("Find more lucky Eevees");
  await notes.getByRole("button", { name: "Add Note" }).click();
  await expect(notes.getByRole("listitem")).toHaveCount(1);
  await notes.getByRole("button", { name: "Exit" }).click();

  await page.getByRole("link", { name: "General" }).click();
  const feed = page.getByRole("list", { name: "Notes feed" });
  await expect(feed.getByRole("listitem")).toHaveText([/Misty.*Trade Fodder.*lucky Eevees/]);
  await feed.getByRole("link", { name: "Trade Fodder" }).click();
  await expect(page).toHaveURL(/\/trade$/);
});
