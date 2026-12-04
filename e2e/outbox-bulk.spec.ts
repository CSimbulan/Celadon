import { expect, test } from "@playwright/test";

// The Outbox's Bulk page: its own Pokémon (shown nowhere else), a Level box up front and a Show
// level switch.

test("bulk Pokémon stay on the Bulk page and show their level", async ({ page }, testInfo) => {
  await page.goto("/signin?next=%2Foutbox");
  await page
    .getByLabel("Dev Email")
    .fill(`outbox-bulk-${testInfo.project.name}-${Date.now()}@example.test`);
  await page.getByRole("button", { name: "Sign In (Dev)" }).click();
  await expect(page.getByText("Add an account first")).toBeVisible();

  const graphql = async (query: string, variables: object = {}) => {
    const res = await page.request.post("/api/graphql", { data: { query, variables } });
    expect(res.ok()).toBe(true);
    const body = await res.json();
    expect(body.errors).toBeUndefined();
    return body.data;
  };
  const { createAccount } = await graphql(`
    mutation {
      createAccount(input: { name: "Ash" }) {
        accounts {
          id
        }
      }
    }
  `);
  // A regular Outbox Pokémon, which the Bulk page doesn't show.
  await graphql(
    `
      mutation ($a: ID!) {
        addTradeFodder(accountId: $a, pokemon: { pokemonId: "PIDGEY" }) {
          id
        }
      }
    `,
    { a: createAccount.accounts[0].id },
  );
  await page.reload();
  const ash = page.getByRole("region", { name: "Ash" });
  await expect(ash.getByRole("button", { name: /^Edit Pidgey/ })).toBeVisible();

  // The switch above the heading goes to the Bulk page.
  const pages = page.getByRole("navigation", { name: "Outbox pages" });
  await pages.getByRole("link", { name: "Bulk" }).click();
  await expect(page).toHaveURL(/\/outbox\/bulk$/);
  await expect(page.getByRole("heading", { name: "Bulk Outbox" })).toBeVisible();
  await expect(pages.getByRole("link", { name: "Bulk" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByText("0 Pokémon to send")).toBeVisible();

  // Add two Mewtwo at level 20 (a bad level is refused first).
  const dialog = page.getByRole("dialog", { name: "Add Bulk Pokémon" });
  await page.getByRole("button", { name: "Add Pokémon", exact: true }).click();
  await dialog.getByRole("combobox", { name: "Pokémon" }).fill("mewtwo");
  await dialog.getByRole("option", { name: /^Mewtwo/ }).click();
  await dialog.getByLabel("Level").fill("60");
  await dialog.getByLabel("Quantity").fill("2");
  await dialog.getByRole("button", { name: "Add", exact: true }).click();
  await expect(dialog.getByText("Levels go from 1 to 51 in half steps")).toBeVisible();
  await dialog.getByLabel("Level").fill("20");
  await dialog.getByRole("button", { name: "Add", exact: true }).click();
  await expect(dialog).toBeHidden();

  const tile = ash.getByRole("button", { name: "Edit Mewtwo, level 20 (2)" });
  await expect(tile).toBeVisible();
  await expect(ash.getByText("Lv 20")).toBeVisible();
  await expect(ash.getByRole("button", { name: /^Edit Pidgey/ })).toHaveCount(0);

  // Show level off hides the level, and stays off after a reload.
  await page.getByRole("switch", { name: "Show level" }).uncheck();
  await expect(ash.getByText("Lv 20")).toHaveCount(0);
  await expect(ash.getByRole("button", { name: "Edit Mewtwo (2)" })).toBeVisible();
  await page.reload();
  await expect(ash.getByRole("button", { name: "Edit Mewtwo (2)" })).toBeVisible();
  await expect(page.getByRole("switch", { name: "Show level" })).not.toBeChecked();

  // Editing shows the level up front.
  await ash.getByRole("button", { name: "Edit Mewtwo (2)" }).click();
  const edit = page.getByRole("dialog", { name: "Edit Mewtwo" });
  await expect(edit.getByLabel("Level")).toHaveValue("20");
  await edit.getByRole("button", { name: "Cancel" }).click();

  // Back on the Outbox, the bulk Mewtwo isn't there.
  await pages.getByRole("link", { name: "Outbox" }).click();
  await expect(page).toHaveURL(/\/outbox$/);
  await expect(ash.getByRole("button", { name: /^Edit Pidgey/ })).toBeVisible();
  await expect(ash.getByRole("button", { name: /Mewtwo/ })).toHaveCount(0);
});
