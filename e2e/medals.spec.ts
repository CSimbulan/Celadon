import { expect, test } from "@playwright/test";
import { addNote } from "./notes";
import { openTab } from "./tabs";

// The Medal tracker: accounts against medals, the same table on desktop and phones. A cell opens
// the account's progress on that medal; a medal's name leads to its editor (checking it off for many
// accounts from there is in check-off.spec.ts).

test("set progress, see tiers, fix targets, add a medal and add a Medal note", async ({
  page,
}, testInfo) => {
  await page.goto("/signin?next=%2Fmedals");
  await page
    .getByLabel("Dev Email")
    // The project name too: desktop and phone can start in the same millisecond.
    .fill(`medals-${testInfo.project.name}-${Date.now()}@example.test`);
  await page.getByRole("button", { name: "Sign In (Dev)" }).click();
  // The first load can be slow while the desktop and phone runs share the dev server.
  await expect(page.getByText("Add an account first")).toBeVisible({ timeout: 20_000 });

  const res = await page.request.post("/api/graphql", {
    data: { query: `mutation { createAccount(input: { name: "Ash" }) { id } }` },
  });
  expect(res.ok()).toBe(true);
  await page.reload();

  const cell = (medal: string) =>
    page.getByRole("button", { name: `${medal} for Ash`, exact: true });
  const dialog = (medal: string) => page.getByRole("dialog", { name: `${medal} · Ash` });
  const openEditor = async (medal: string) => {
    await page.getByRole("button", { name: `Check Off ${medal}`, exact: true }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Edit Medal" }).click();
  };

  // Type a count: commas are fine; the rank and the bar to the next tier follow as you type.
  async function setCount(medal: string, value: string) {
    await cell(medal).click();
    await dialog(medal).getByLabel("Progress").fill(value);
    await dialog(medal).getByRole("button", { name: "Save" }).click();
    await expect(dialog(medal)).toBeHidden();
  }
  await cell("Jogger").click();
  const jog = dialog("Jogger");
  await jog.getByLabel("Progress").fill("1,234");
  await expect(jog.getByRole("button", { name: /^Gold/ })).toHaveAttribute("aria-pressed", "true");
  await expect(jog.getByRole("progressbar", { name: "1,234 of 10,000 to Platinum" })).toBeVisible();
  await jog.getByRole("button", { name: "Save" }).click();
  await expect(jog).toBeHidden();
  await expect(cell("Jogger")).toContainText("Gold");
  await expect(cell("Jogger")).toContainText("1,234");

  // Compact shows only the tier.
  await page.getByRole("button", { name: "Compact" }).click();
  await expect(cell("Jogger")).toContainText("Gold");
  await expect(cell("Jogger")).not.toContainText("1,234");
  await page.getByRole("button", { name: "Detailed" }).click();

  // Show Rank As: Text swaps the medal pictures for the colored rank chips (saved per device).
  const rankAs = page.getByLabel("Show Rank As");
  await expect(rankAs).toHaveValue("image");
  await expect(cell("Jogger").locator("img")).toHaveCount(1);
  await rankAs.selectOption("Text");
  await expect(cell("Jogger").locator("img")).toHaveCount(0);
  await expect(cell("Jogger")).toContainText("Gold");
  await rankAs.selectOption("Image");

  // A rank button picks the rank and leaves the count empty; leaving with a change asks first.
  // The dialog says when it was last saved.
  await cell("Jogger").click();
  await expect(jog.getByText(/^Updated just now/)).toBeVisible();
  await jog.getByRole("button", { name: /^Silver/ }).click();
  await expect(jog.getByLabel("Progress")).toHaveValue("");
  await expect(jog.getByRole("button", { name: /^Silver/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.keyboard.press("Escape");
  const discard = page.getByRole("dialog", { name: "Discard Changes?" });
  await discard.getByRole("button", { name: "Keep Editing" }).click();
  await expect(discard).toBeHidden();
  await expect(jog.getByRole("button", { name: /^Silver/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await jog.getByRole("button", { name: "Exit" }).click();
  await discard.getByRole("button", { name: "Discard" }).click();
  await expect(jog).toBeHidden();
  await expect(cell("Jogger")).toContainText("1,234");

  // A rank with no count: Detailed shows only the rank; typing a count picks its rank again.
  await cell("Collector").click();
  const collector = dialog("Collector");
  await collector.getByRole("button", { name: /^Gold/ }).click();
  await collector.getByRole("button", { name: "Save" }).click();
  await expect(collector).toBeHidden();
  await expect(cell("Collector")).toContainText("Gold");
  await expect(cell("Collector").getByRole("progressbar")).toHaveCount(0);
  await cell("Collector").click();
  await expect(collector.getByLabel("Progress")).toHaveValue("");
  await collector.getByLabel("Progress").fill("40");
  await expect(collector.getByRole("button", { name: /^Bronze/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await collector.getByRole("button", { name: "Save" }).click();
  await expect(cell("Collector")).toContainText("Bronze");
  await expect(cell("Collector")).toContainText("40");

  // A bad count shows its problem and isn't saved.
  await cell("Breeder").click();
  const breeder = dialog("Breeder");
  await breeder.getByLabel("Progress").fill("-3");
  await expect(breeder.getByText("Can't be negative")).toBeVisible();
  await breeder.getByRole("button", { name: "Save" }).click();
  // Still open (the dialog's own wrapper has no size, so check its field).
  await expect(breeder.getByLabel("Progress")).toBeVisible();
  await breeder.getByRole("button", { name: "Exit" }).click();
  await page
    .getByRole("dialog", { name: "Discard Changes?" })
    .getByRole("button", { name: "Discard" })
    .click();
  await expect(breeder).toBeHidden();

  // Legacy 50, the last medal: one rank, Don't Have or the level on it (41 to 50).
  await cell("Legacy 50").click();
  const legacy = dialog("Legacy 50");
  await expect(legacy.getByRole("button", { name: "Don't Have" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await legacy.getByRole("button", { name: "Level 44" }).click();
  await legacy.getByRole("button", { name: "Save" }).click();
  await expect(legacy).toBeHidden();
  await expect(cell("Legacy 50")).toContainText("Level 44");
  // It has no targets to change, so its name leads to no editor.
  await page.getByRole("button", { name: "Check Off Legacy 50" }).click();
  const legacyOff = page.getByRole("dialog", { name: "Check Off Legacy 50" });
  // Ash's level, in the account list (Level 44 is one of the buttons above it too).
  await expect(legacyOff.getByRole("listitem")).toContainText("Level 44");
  await expect(legacyOff.getByRole("button", { name: "Edit Medal" })).toHaveCount(0);
  await legacyOff.getByRole("button", { name: "Cancel" }).click();
  await expect(legacyOff).toBeHidden();

  // Fix a built-in medal's targets from its column header: platinum at 1,000 makes 1,234 platinum.
  await openEditor("Jogger");
  const edit = page.getByRole("dialog", { name: "Edit Jogger" });
  await edit.getByLabel("Gold").fill("500");
  await edit.getByLabel("Platinum").fill("1000");
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(edit).toBeHidden();
  await expect(cell("Jogger")).toContainText("Platinum");
  // Platinum cells show only the badge until Show Platinum details is on.
  await expect(cell("Jogger")).not.toContainText("1,234");
  const platinumDetails = page.getByRole("switch", { name: "Show Platinum details" });
  await platinumDetails.check();
  await expect(cell("Jogger")).toContainText("1,234");
  await platinumDetails.uncheck();
  await expect(cell("Jogger")).not.toContainText("1,234");

  // Add a medal of one's own.
  await page.getByRole("button", { name: "Add Medal" }).click();
  const add = page.getByRole("dialog", { name: "Add Medal" });
  await add.getByLabel("Name").fill("Shiny Hunter");
  await add.getByRole("button", { name: "Add Medal" }).click();
  await expect(add.getByText("Fill in all four targets")).toBeVisible();
  for (const [tier, value] of [
    ["Bronze", "1"],
    ["Silver", "10"],
    ["Gold", "100"],
    ["Platinum", "500"],
  ])
    await add.getByLabel(tier).fill(value);
  await add.getByRole("button", { name: "Add Medal" }).click();
  await expect(add).toBeHidden();
  await setCount("Shiny Hunter", "12");
  await expect(cell("Shiny Hunter")).toContainText("Silver");

  // Saved.
  await page.reload();
  await expect(cell("Jogger")).toContainText("Platinum");
  await expect(cell("Shiny Hunter")).toContainText("12");

  // "Not Platinum Yet" hides Jogger (Ash's only account is platinum on it).
  await page.getByRole("button", { name: "Not Platinum Yet" }).click();
  await expect(cell("Jogger")).toHaveCount(0);
  await expect(cell("Collector")).toBeVisible();
  await page.getByRole("button", { name: "Not Platinum Yet" }).click();

  // Search: a medal chip keeps just that medal.
  const search = page.getByRole("combobox", { name: "Search" });
  await search.fill("jog");
  await page
    .getByRole("listbox", { name: "Suggestions" })
    .getByRole("option", { name: /^Jogger/ })
    .click();
  await expect(cell("Jogger")).toBeVisible();
  await expect(cell("Collector")).toHaveCount(0);
  await page.getByRole("button", { name: "Clear Search" }).click();
  await expect(cell("Collector")).toBeVisible();

  // Delete the medal of one's own.
  await openEditor("Shiny Hunter");
  await page
    .getByRole("dialog", { name: "Edit Shiny Hunter" })
    .getByRole("button", { name: "Delete This Medal" })
    .click();
  await page
    .getByRole("dialog", { name: "Delete Shiny Hunter?" })
    .getByRole("button", { name: "Delete" })
    .click();
  await expect(cell("Shiny Hunter")).toHaveCount(0);

  // A Medal note shows in the Accounts tab's feed, linked back here.
  await page.getByRole("button", { name: "Medal notes for Ash" }).click();
  const notes = page.getByRole("dialog", { name: "Ash Notes · Medals" });
  await addNote(page, notes, "Walk 9 km for Jogger");
  await expect(notes.getByRole("listitem")).toHaveCount(1);
  await notes.getByRole("button", { name: "Exit" }).click();

  await openTab(page, "Accounts");
  const feed = page.getByRole("list", { name: "Notes feed" });
  await expect(feed.getByRole("listitem")).toHaveText([/Ash.*Medals.*Walk 9 km/]);
  await feed.getByRole("link", { name: "Medals" }).click();
  await expect(page).toHaveURL(/\/medals\/[0-9a-f]{24}$/);
});
