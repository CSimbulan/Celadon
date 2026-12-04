import { expect, test } from "@playwright/test";

// The Medal tracker: a medals × accounts table on desktop, one account's list on phones. Both
// name each count's cell the same way ("Jogger for Ash"), so this test runs on both projects.

test("type counts, see tiers, fix targets, add a medal and add a Medal note", async ({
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

  // Type a count in place: commas are fine; the tier and the way to the next one follow.
  async function typeCount(medal: string, value: string) {
    await page.getByRole("button", { name: new RegExp(`^${medal} for Ash`) }).click();
    const input = page.getByRole("textbox", { name: `${medal} for Ash` });
    await input.fill(value);
    await input.press("Enter");
  }
  await typeCount("Jogger", "1,234");
  const jogger = page.getByRole("button", { name: /^Jogger for Ash/ });
  await expect(jogger).toContainText("1,234");
  await expect(jogger).toContainText("Gold");
  await expect(
    page.getByRole("progressbar", { name: "1,234 of 10,000 to Platinum" }),
  ).toBeVisible();

  // A bad count stays open with its problem.
  await page.getByRole("button", { name: /^Breeder for Ash/ }).click();
  await page.getByRole("textbox", { name: "Breeder for Ash" }).fill("-3");
  await page.getByRole("textbox", { name: "Breeder for Ash" }).press("Enter");
  await expect(page.getByText("Can't be negative")).toBeVisible();
  await page.getByRole("textbox", { name: "Breeder for Ash" }).press("Escape");

  // Fix a built-in medal's targets: Jogger platinum at 1,000 makes 1,234 platinum.
  await page.getByRole("button", { name: "Edit Jogger" }).click();
  const edit = page.getByRole("dialog", { name: "Edit Jogger" });
  await edit.getByLabel("Gold").fill("500");
  await edit.getByLabel("Platinum").fill("1000");
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(edit).toBeHidden();
  await expect(jogger).toContainText("Platinum");
  await expect(
    page.getByText("10 · 100 · 500 · 1,000 (changed)").filter({ visible: true }),
  ).toBeVisible();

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
  await typeCount("Shiny Hunter", "12");
  await expect(page.getByRole("button", { name: /^Shiny Hunter for Ash/ })).toContainText("Silver");

  // Saved.
  await page.reload();
  await expect(jogger).toContainText("Platinum");
  await expect(page.getByRole("button", { name: /^Shiny Hunter for Ash/ })).toContainText("12");

  // "Not Platinum Yet" hides Jogger (Ash's only account is platinum on it).
  await page.getByRole("button", { name: "Not Platinum Yet" }).click();
  await expect(jogger).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Collector for Ash/ })).toBeVisible();
  await page.getByRole("button", { name: "Not Platinum Yet" }).click();

  // Search: a medal chip keeps just that medal.
  const search = page.getByRole("combobox", { name: "Search" });
  await search.fill("jog");
  await page
    .getByRole("listbox", { name: "Suggestions" })
    .getByRole("option", { name: /^Jogger/ })
    .click();
  await expect(jogger).toBeVisible();
  await expect(page.getByRole("button", { name: /^Collector for Ash/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Clear Search" }).click();
  await expect(page.getByRole("button", { name: /^Collector for Ash/ })).toBeVisible();

  // Delete the medal of one's own.
  await page.getByRole("button", { name: "Edit Shiny Hunter" }).click();
  await page
    .getByRole("dialog", { name: "Edit Shiny Hunter" })
    .getByRole("button", { name: "Delete This Medal" })
    .click();
  await page
    .getByRole("dialog", { name: "Delete Shiny Hunter?" })
    .getByRole("button", { name: "Delete" })
    .click();
  await expect(page.getByRole("button", { name: /^Shiny Hunter for Ash/ })).toHaveCount(0);

  // A Medal note shows in the General tab's feed, linked back here.
  await page.getByRole("button", { name: "Medal notes for Ash" }).click();
  const notes = page.getByRole("dialog", { name: "Ash Notes · Medals" });
  await notes.getByLabel("New Note").fill("Walk 9 km for Jogger");
  await notes.getByRole("button", { name: "Add Note" }).click();
  await expect(notes.getByRole("listitem")).toHaveCount(1);
  await notes.getByRole("button", { name: "Exit" }).click();

  await page.getByRole("link", { name: "General" }).click();
  const feed = page.getByRole("list", { name: "Notes feed" });
  await expect(feed.getByRole("listitem")).toHaveText([/Ash.*Medals.*Walk 9 km/]);
  await feed.getByRole("link", { name: "Medals" }).click();
  await expect(page).toHaveURL(/\/medals$/);
});
