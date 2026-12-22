import { expect, test } from "@playwright/test";

// Tools in the top bar, and the Rising Star Tracker: check a boss in the table, then an account's
// own page (cards, older raids, Undo). The bosses are the sample ones (src/server/raids/sample.ts).

test("check raid bosses in the table and on an account's page", async ({ page }, testInfo) => {
  await page.goto("/signin?next=%2Funown");
  await page
    .getByLabel("Dev Email")
    .fill(`tools-${testInfo.project.name}-${Date.now()}@example.test`);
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

  // Tools is a dropdown after the tabs; on phones, the end of the tab dropdown.
  const nav = page.getByRole("navigation", { name: "Dashboard" });
  const openTools = async (item: string) => {
    if (page.viewportSize()!.width >= 768) {
      await nav.getByRole("button", { name: "Tools", exact: true }).click();
    } else await nav.getByRole("button", { name: /^Tab/ }).click();
    await page.getByRole("menuitem", { name: item, exact: true }).click();
  };
  await openTools("All Tools");
  await expect(page.getByRole("heading", { name: "Tools", level: 1 })).toBeVisible();
  await expect(page.getByRole("main").getByRole("link", { name: /Rising Star/ })).toBeVisible();
  await openTools("Rising Star Tracker");
  await expect(page.getByRole("heading", { name: "Rising Star Tracker", level: 1 })).toBeVisible();

  // The table: each version of a boss is its own checkbox, saved on click.
  const box = (boss: string, account: string) =>
    page.getByRole("checkbox", { name: `${boss} for ${account}`, exact: true });
  await box("Ho-Oh", "Ash").click();
  await box("Shadow Lapras", "Ash").click();
  await expect(page.getByRole("row", { name: /Ash/ })).toContainText("2 of 9");
  await expect(page.getByRole("row", { name: /Misty/ })).toContainText("0 of 9");
  await expect(box("Lapras", "Ash")).not.toBeChecked();
  await page.reload();
  await expect(box("Ho-Oh", "Ash")).toBeChecked();
  await expect(box("Shadow Lapras", "Ash")).toBeChecked();

  // Ash's own page.
  await page.getByRole("link", { name: "Ash", exact: true }).last().click();
  const current = page.getByRole("region", { name: "Current Raid Bosses" });
  const all = page.getByRole("region", { name: "All Raided Pokémon" });
  await expect(current).toContainText("2 of 9 raided");
  await current.getByRole("checkbox", { name: "Mega Charizard X" }).click();
  await expect(current).toContainText("3 of 9 raided");
  await expect(all.getByRole("checkbox", { name: "Mega Charizard X" })).toBeChecked();

  // One from an older raid.
  await all.getByRole("combobox", { name: "Add Pokémon" }).fill("groudon");
  await page.getByRole("option", { name: /Groudon/ }).click();
  await all.getByRole("button", { name: "Primal", exact: true }).click();
  await all.getByRole("button", { name: "Add", exact: true }).click();
  await expect(all.getByText("Added Primal Groudon.")).toBeVisible();
  await expect(all).toContainText("4 raided");

  // Take it off, and put it back.
  await all.getByRole("checkbox", { name: "Primal Groudon" }).click();
  await expect(all).toContainText("3 raided");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(all.getByRole("checkbox", { name: "Primal Groudon" })).toBeVisible();
  await page.reload();
  await expect(all).toContainText("4 raided");
});
