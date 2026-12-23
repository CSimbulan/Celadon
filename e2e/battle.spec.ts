import { expect, test } from "@playwright/test";
import { addNote, openAddNote } from "./notes";
import { openTab } from "./tabs";

// Battle Parties: a heatmap on desktop, one account's list on phones. Both name each party's
// button the same way ("Fire party for Ash"), so this test runs unchanged on both projects.

test("build, tag, rate and filter a battle party, and add a Battle note", async ({
  page,
  isMobile,
}, testInfo) => {
  await page.goto("/signin?next=%2Fbattle");
  await page.getByLabel("Dev Email").fill(
    // The project name too: desktop and phone can start in the same millisecond.
    `battle-${testInfo.project.name}-${Date.now()}@example.test`,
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
  await expect(page.getByText("38 of 38 parties need work")).toBeVisible();

  await page.getByRole("button", { name: "Fire party for Ash", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Ash · Fire Party" });
  await expect(dialog.getByText("No Pokémon yet")).toBeVisible();

  // The picker offers every Pokémon...
  const search = dialog.getByRole("combobox", { name: "Add Pokémon" });
  await search.fill("lapras");
  await dialog.getByRole("option", { name: /^Lapras/ }).click();
  // ...or only Fire ones when asked.
  await dialog.getByLabel("Only Fire type").check();
  await search.fill("lapras");
  await expect(dialog.getByText("No Pokémon match.")).toBeVisible();
  await search.fill("chari");
  await dialog.getByRole("option", { name: /^Charizard/ }).click();
  await expect(dialog.getByText("Pokémon (2 of 6)")).toBeVisible();
  // Reorder by the grips, here with the keyboard: Space picks up, an arrow moves, Space drops.
  const grips = dialog.getByRole("button", { name: /^Drag / });
  await expect(grips.first()).toHaveAccessibleName("Drag Lapras");
  await grips.last().press("Space");
  await expect(page.getByText("Charizard moved to position 2 of 2.")).toBeAttached();
  await page.keyboard.press("ArrowUp");
  await expect(page.getByText("Charizard moved to position 1 of 2.")).toBeAttached();
  await page.keyboard.press("Space");
  await expect(grips.first()).toHaveAccessibleName("Drag Charizard");
  await dialog.getByRole("button", { name: "Remove Lapras" }).click();
  await expect(dialog.getByText("Pokémon (1 of 6)")).toBeVisible();
  // A Pokémon just added can have notes straight away: they're saved with the party.
  const pokemonNotes = page.getByRole("dialog", { name: "Ash · Charizard Notes" });
  await dialog.getByRole("button", { name: "Notes for Charizard", exact: true }).click();
  await addNote(page, pokemonNotes, "Use in raids");
  await expect(pokemonNotes.getByRole("list", { name: "Notes to Add" })).toContainText(
    "Use in raids",
  );
  await pokemonNotes.getByRole("button", { name: "Exit" }).click();
  await expect(pokemonNotes).toBeHidden();
  await expect(dialog.getByRole("button", { name: "Notes for Charizard (1 open)" })).toBeVisible();

  // Tags that can't go together turn each other off.
  const charizard = dialog.getByRole("listitem").filter({ hasText: "Charizard" });
  await charizard.getByRole("button", { name: "Shadow" }).click();
  await charizard.getByRole("button", { name: "Mega" }).click();
  await expect(charizard.getByRole("button", { name: "Mega" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(charizard.getByRole("button", { name: "Shadow" })).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  // So do the sizes: it's XXL in the end.
  await charizard.getByRole("button", { name: "XXS" }).click();
  await charizard.getByRole("button", { name: "XXL" }).click();
  await expect(charizard.getByRole("button", { name: "XXL" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(charizard.getByRole("button", { name: "XXS" })).toHaveAttribute(
    "aria-pressed",
    "false",
  );

  // The radio itself is hidden inside its pill; people click the pill.
  await dialog.locator("label").filter({ hasText: /^S$/ }).click();
  await expect(dialog.getByRole("radio", { name: "S", exact: true })).toBeChecked();

  // Details: CP is worked out from the level and IVs; a bad IV stops the save.
  await dialog.getByRole("button", { name: "Details for Charizard" }).click();
  await dialog.getByLabel("Level").fill("40");
  await dialog.getByLabel("Attack IV").fill("16");
  await dialog.getByLabel("Defense IV").fill("15");
  await dialog.getByLabel("HP IV").fill("15");
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await expect(
    dialog.getByText("Check Charizard's details. Attack IV: IVs go from 0 to 15"),
  ).toBeVisible();
  await dialog.getByLabel("Attack IV").fill("15");
  await expect(dialog.getByLabel("CP")).toHaveValue("2889");
  // The level is worked out from the CP too; numbers that don't add up get a red note.
  await dialog.getByLabel("Level").fill("");
  await expect(dialog.getByLabel("CP")).toHaveValue("");
  await dialog.getByLabel("CP").fill("2890");
  await expect(
    dialog.getByText("These don't add up: no level gives CP 2890 with these IVs."),
  ).toBeVisible();
  await dialog.getByLabel("CP").fill("2889");
  await expect(dialog.getByLabel("Level")).toHaveValue("40");
  await expect(dialog.getByText(/These don't add up/)).toHaveCount(0);
  // A typed CP is kept when the level changes; the note shows until they agree again.
  await dialog.getByLabel("Level").fill("41");
  await expect(dialog.getByLabel("CP")).toHaveValue("2889");
  await expect(dialog.getByText(/These don't add up: level 41/)).toBeVisible();
  await dialog.getByLabel("Level").fill("40");
  await expect(dialog.getByText(/These don't add up/)).toHaveCount(0);
  await dialog.getByLabel("Fast Move").click();
  await page.getByRole("option", { name: "Fire Spin" }).click();
  await dialog.getByLabel("Charged Move", { exact: true }).click();
  await page.getByRole("option", { name: "Blast Burn (Elite)" }).click();
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText("37 of 38 parties need work")).toBeVisible();

  // Saved.
  await page.reload();
  await expect(page.getByText("37 of 38 parties need work")).toBeVisible();
  await page.getByRole("button", { name: "Fire party for Ash", exact: true }).click();
  await expect(dialog.getByRole("radio", { name: "S", exact: true })).toBeChecked();
  await expect(
    dialog
      .getByRole("listitem")
      .filter({ hasText: "Charizard" })
      .getByRole("button", { name: "Mega" }),
  ).toHaveAttribute("aria-pressed", "true");
  // Its note was saved with the party; on a saved Pokémon, a note saves straight away.
  await dialog.getByRole("button", { name: "Notes for Charizard (1 open)" }).click();
  await expect(
    pokemonNotes.getByRole("listitem").filter({ hasText: "Use in raids" }),
  ).toBeVisible();
  await addNote(page, pokemonNotes, "Power up first");
  await pokemonNotes.getByRole("button", { name: "Exit" }).click();
  await expect(pokemonNotes).toBeHidden();
  await expect(dialog.getByRole("button", { name: "Notes for Charizard (2 open)" })).toBeVisible();
  // The party's notes list it too, naming the Pokémon.
  await expect(
    dialog
      .getByRole("list", { name: "Notes" })
      .getByRole("listitem")
      .filter({ hasText: "Use in raids" }),
  ).toBeVisible();
  await dialog.getByRole("button", { name: "Notes for Charizard (2 open)" }).click();
  for (const text of ["Use in raids", "Power up first"]) {
    const note = pokemonNotes.getByRole("listitem").filter({ hasText: text });
    await note.getByRole("button", { name: "Note actions" }).click();
    await page.getByRole("menuitem", { name: "Delete" }).click();
    await page
      .getByRole("dialog", { name: "Delete Note?" })
      .getByRole("button", { name: "Delete" })
      .click();
    await expect(note).toHaveCount(0);
  }
  await expect(pokemonNotes.getByText("No notes on this Pokémon yet.")).toBeVisible();
  await pokemonNotes.getByRole("button", { name: "Exit" }).click();
  await dialog.getByRole("button", { name: "Cancel" }).click();

  // "Needs Work Only" hides the S-ranked party from the phone list (the grid fades it instead).
  await page.getByRole("button", { name: "Needs Work Only" }).click();
  if (isMobile)
    await expect(page.getByRole("button", { name: "Fire party for Ash", exact: true })).toHaveCount(
      0,
    );
  await expect(
    page.getByRole("button", { name: "Water party for Ash", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Needs Work Only" }).click();

  // Search: Pokémon text and tags keep the accounts and parties that have a match (the grid fades
  // the other parties, the phone list hides them); account chips pick accounts.
  const searchBox = page.getByRole("combobox", { name: "Search" });
  await searchBox.fill("chari");
  await searchBox.press("Enter");
  await expect(page.getByText("18 of 19 parties need work")).toBeVisible();
  await expect(page.getByRole("button", { name: "Fire party for Misty", exact: true })).toHaveCount(
    0,
  );
  await expect(page.getByRole("button", { name: "Fire party for Ash", exact: true })).toBeVisible();
  if (isMobile)
    await expect(
      page.getByRole("button", { name: "Water party for Ash", exact: true }),
    ).toHaveCount(0);
  await page.getByRole("button", { name: "Clear Search" }).click();
  await searchBox.fill("mis");
  await page.getByRole("option", { name: /^Misty/ }).click();
  await expect(page.getByText("19 of 19 parties need work")).toBeVisible();
  await page.getByRole("button", { name: "Clear Search" }).click();
  await searchBox.fill("meg");
  await page.getByRole("option", { name: /^Mega/ }).click();
  await expect(page.getByText("18 of 19 parties need work")).toBeVisible();
  await page.getByRole("button", { name: "Clear Search" }).click();
  // Its size is a tag too.
  await searchBox.fill("xxl");
  await page.getByRole("option", { name: /^XXL/ }).click();
  await expect(page.getByText("18 of 19 parties need work")).toBeVisible();
  await page.getByRole("button", { name: "Clear Search" }).click();
  await expect(page.getByText("37 of 38 parties need work")).toBeVisible();

  // Party Icons Large (the default), Small or Compact, remembered on this device.
  const view = page.getByRole("group", { name: "View" });
  await expect(view.getByRole("button", { name: "Party Icons Large" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await view.getByRole("button", { name: "Compact" }).click();
  await page.reload();
  await expect(view.getByRole("button", { name: "Compact" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await view.getByRole("button", { name: "Party Icons Large" }).click();

  // Tapping a type opens its page: every account's party for it, one card each.
  await page.getByRole("link", { name: "Compare Fire parties" }).click();
  await expect(page).toHaveURL(/\/battle\/fire$/);
  await expect(page.getByRole("heading", { name: "Fire Parties" })).toBeVisible();
  const ashCard = page.getByRole("listitem", { name: "Ash", exact: true });
  await expect(ashCard.getByRole("listitem")).toHaveText([
    /XXL\s*Charizard\s*Lv 40 · CP 2889\s*100% 15\/15\/15\s*Fire Spin\s*Blast Burn\s*–/,
    "Empty",
    "Empty",
    "Empty",
    "Empty",
    "Empty",
  ]);
  // A note on one Pokémon saves straight away, without the details' Save (the dialog says so).
  await ashCard.getByRole("button", { name: /^XXL Charizard's details for Ash/ }).click();
  const details = page.getByRole("dialog", { name: "Charizard" });
  const adding = await openAddNote(page, details);
  await expect(adding.getByText("You don't need to click Save on its details.")).toBeVisible();
  await adding.getByLabel("Note", { exact: true }).fill("Check its moves");
  await adding.getByRole("button", { name: "Save" }).click();
  await expect(adding).toBeHidden();
  await details.getByRole("button", { name: "Cancel" }).click();
  await expect(details).toBeHidden();
  await ashCard
    .getByRole("button", { name: /^XXL Charizard's details for Ash \(1 open notes\)/ })
    .click();
  const charizardNote = details.getByRole("listitem").filter({ hasText: "Check its moves" });
  await charizardNote.getByRole("button", { name: "Note actions" }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await page
    .getByRole("dialog", { name: "Delete Note?" })
    .getByRole("button", { name: "Delete" })
    .click();
  await expect(details.getByText("No notes on this Pokémon yet.")).toBeVisible();
  await details.getByRole("button", { name: "Cancel" }).click();
  const mistyCard = page.getByRole("listitem", { name: "Misty", exact: true });
  await expect(mistyCard.getByRole("listitem", { name: "Empty slot" })).toHaveCount(6);
  // The search here too: an account chip, then a Pokémon no party has.
  const typeSearch = page.getByRole("combobox", { name: "Search" });
  await typeSearch.fill("mis");
  await page.getByRole("option", { name: /^Misty/ }).click();
  await expect(ashCard).toHaveCount(0);
  await expect(mistyCard).toBeVisible();
  await page.getByRole("button", { name: "Clear Search" }).click();
  await typeSearch.fill("lapras");
  await expect(page.getByText("No accounts match the filters.")).toBeVisible();
  await page.getByRole("button", { name: "Clear Search" }).click();
  await expect(ashCard).toBeVisible();
  // Edit Party opens the editor on this page.
  await mistyCard.getByRole("button", { name: "Edit Fire party for Misty" }).click();
  await page
    .getByRole("dialog", { name: "Misty · Fire Party" })
    .getByRole("button", { name: "Cancel" })
    .click();
  // The type chips switch type; All Types goes back.
  await page.getByRole("link", { name: "Water parties" }).click();
  await expect(page).toHaveURL(/\/battle\/water$/);
  await expect(page.getByRole("heading", { name: "Water Parties" })).toBeVisible();
  await page.getByRole("link", { name: "All Types" }).click();
  await expect(page).toHaveURL(/\/battle$/);

  // A Battle note shows in the Accounts tab's feed, linked back here.
  if (isMobile) await page.getByLabel("Account", { exact: true }).selectOption({ label: "Misty" });
  await page.getByRole("button", { name: "Battle notes for Misty" }).click();
  const notes = page.getByRole("dialog", { name: "Misty Notes · Battle Parties" });
  await addNote(page, notes, "Power up a Water team");
  await expect(notes.getByRole("listitem")).toHaveCount(1);
  await notes.getByRole("button", { name: "Exit" }).click();

  await openTab(page, "Accounts");
  const feed = page.getByRole("list", { name: "Notes feed" });
  await expect(feed.getByRole("listitem")).toHaveText([/Misty.*Battle Parties.*Water team/]);
  await feed.getByRole("link", { name: "Battle Parties" }).click();
  await expect(page).toHaveURL(/\/battle\/[0-9a-f]{24}$/);
});
