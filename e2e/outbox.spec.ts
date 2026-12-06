import { expect, test } from "@playwright/test";
import { slowNextOperation } from "./slow-operation";
import { openTab } from "./tabs";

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

  // Ash in a group and Misty on Mystic, for the search's group and team chips.
  for (const [name, group, team] of [
    ["Ash", "Raid Team", "NONE"],
    ["Misty", null, "MYSTIC"],
  ]) {
    const res = await page.request.post("/api/graphql", {
      data: {
        query: `mutation ($name: String!, $group: String, $team: Team) {
          createAccount(input: { name: $name, team: $team }, newGroupName: $group) { id }
        }`,
        variables: { name, group, team },
      },
    });
    expect(res.ok()).toBe(true);
    expect((await res.json()).errors).toBeUndefined();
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

  // Search: picks become chips, and anything that matches any chip shows.
  const search = page.getByRole("combobox", { name: "Search" });
  await search.fill("luck");
  await page.getByRole("option", { name: /^Lucky/ }).click();
  await expect(page.getByText("2 matching Pokémon")).toBeVisible();
  await expect(page.getByRole("region", { name: "Ash" })).toHaveCount(0);
  await search.fill("ash");
  await search.press("Enter"); // The first suggestion: the account
  await expect(page.getByRole("button", { name: "Remove Ash", exact: true })).toBeVisible();
  await expect(page.getByText("5 matching Pokémon")).toBeVisible();
  await expect(page.getByRole("region", { name: "Misty" })).toBeVisible();
  // Backspace in the empty box removes the last chip; X removes any.
  await search.press("Backspace");
  await expect(page.getByText("2 matching Pokémon")).toBeVisible();
  await page.getByRole("button", { name: "Remove Lucky", exact: true }).click();
  await expect(page.getByText("5 Pokémon to send")).toBeVisible();
  // Typed text searches names, dex numbers and notes at once, and can be kept as a chip.
  await search.fill("hundo");
  await expect(page.getByText("3 matching Pokémon")).toBeVisible();
  await page.getByRole("option", { name: "Search for “hundo”" }).click();
  await expect(search).toHaveValue("");
  await expect(page.getByRole("button", { name: "Remove hundo", exact: true })).toBeVisible();
  await expect(page.getByText("3 matching Pokémon")).toBeVisible();
  await page.getByRole("button", { name: "Clear Search" }).click();
  // A group chip finds its accounts' Pokémon.
  await search.fill("raid");
  await page.getByRole("option", { name: /^Raid Team/ }).click();
  await expect(page.getByRole("button", { name: "Remove Raid Team", exact: true })).toBeVisible();
  await expect(page.getByText("3 matching Pokémon")).toBeVisible();
  await page.getByRole("button", { name: "Clear Search" }).click();
  // A team chip finds its accounts' Pokémon; a team's name works as text too.
  await search.fill("myst");
  await page.getByRole("option", { name: /^Mystic/ }).click();
  await expect(page.getByRole("button", { name: "Remove Mystic", exact: true })).toBeVisible();
  await expect(page.getByText("2 matching Pokémon")).toBeVisible();
  await page.getByRole("button", { name: "Clear Search" }).click();
  await search.fill("mystic&lucky");
  await expect(page.getByText("2 matching Pokémon")).toBeVisible();
  await page.getByRole("button", { name: "Clear Search" }).click();
  // One chip can combine parts: "," is or, "&" is and, read left to right; brackets group.
  await search.fill("eevee&misty,ash");
  await expect(page.getByRole("listbox", { name: "Suggestions" }).getByRole("option")).toHaveText([
    "Search for “eevee&misty,ash”",
  ]);
  await search.press("Enter");
  await expect(page.getByText("5 matching Pokémon")).toBeVisible();
  await page.getByRole("button", { name: "Remove eevee&misty,ash", exact: true }).click();
  await search.fill("eevee&(misty,ash)");
  await expect(page.getByText("2 matching Pokémon")).toBeVisible();
  await page.getByRole("button", { name: "Clear Search" }).click();

  // X removes a Pokémon; Undo puts it back, even pressed before the removal's answer comes back.
  const removalAnswered = await slowNextOperation(page, "DeleteTradeFodder");
  await misty.getByRole("button", { name: "Remove Lucky Eevee from Misty" }).click();
  await expect(misty.getByRole("button", { name: /^Edit Lucky Eevee/ })).toHaveCount(0);
  await expect(page.getByText("Removed Lucky Eevee ×2 from Misty.")).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  await removalAnswered();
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

  // An Outbox note shows in the Accounts tab's feed, linked back here.
  await misty.getByRole("button", { name: "Outbox notes for Misty" }).click();
  const notes = page.getByRole("dialog", { name: "Misty Notes · Outbox" });
  await notes.getByLabel("New Note").fill("Find more lucky Eevees");
  await notes.getByRole("button", { name: "Add Note" }).click();
  await expect(notes.getByRole("listitem")).toHaveCount(1);
  await notes.getByRole("button", { name: "Exit" }).click();

  await openTab(page, "Accounts");
  const feed = page.getByRole("list", { name: "Notes feed" });
  await expect(feed.getByRole("listitem")).toHaveText([/Misty.*Outbox.*lucky Eevees/]);
  await feed.getByRole("link", { name: "Outbox" }).click();
  await expect(page).toHaveURL(/\/outbox\/[0-9a-f]{24}$/);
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
