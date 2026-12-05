import { expect, test } from "@playwright/test";

// The main account: one per owner, starred and moved to the top of Your Order on General; on the
// Outbox the Lucky with Main menu gives its lucky friends a gold border (Highlight) or shows only
// them (Show Only).

test("mark a main account and see its lucky friends highlighted on the Outbox", async ({
  page,
}, testInfo) => {
  await page.goto("/signin?next=%2Faccounts");
  await page
    .getByLabel("Dev Email")
    // The project name too: desktop and phone can start in the same millisecond.
    .fill(`main-${testInfo.project.name}-${Date.now()}@example.test`);
  await page.getByRole("button", { name: "Sign In (Dev)" }).click();
  await expect(page.getByRole("heading", { name: "Accounts", level: 1 })).toBeVisible();

  async function gql(query: string, variables: object) {
    const res = await page.request.post("/api/graphql", { data: { query, variables } });
    expect(res.ok()).toBe(true);
    const body = await res.json();
    expect(body.errors).toBeUndefined();
    return body.data;
  }
  const ids: Record<string, string> = {};
  for (const name of ["Ash", "Misty", "Brock"]) {
    const data = await gql(
      `mutation ($name: String!) { createAccount(input: { name: $name }) { accounts { id name } } }`,
      { name },
    );
    ids[name] = data.createAccount.accounts.find((a: { name: string }) => a.name === name).id;
  }
  await gql(
    `mutation ($a: ID!, $b: ID!) { setLucky(accountId: $a, otherAccountId: $b, lucky: true) { id } }`,
    { a: ids.Misty, b: ids.Brock },
  );
  await page.reload();

  const grips = page.getByRole("button", { name: /^Drag / });
  await expect(grips.first()).toHaveAccessibleName("Drag Ash");

  // Marking Misty as main stars her and moves her to the top.
  await page.getByRole("button", { name: "More for Misty" }).click();
  await page.getByRole("menuitem", { name: "Mark as Main" }).click();
  await expect(grips.first()).toHaveAccessibleName("Drag Misty");
  const table = page.getByRole("table");
  await expect(table.getByTitle("Main account")).toHaveCount(1);
  await expect(table.getByRole("img", { name: "Favorite" })).toHaveCount(1);

  // The main account can't be unstarred.
  await page.getByRole("button", { name: "More for Misty" }).click();
  await expect(page.getByRole("menuitem", { name: "Unmark as Favorite" })).toBeDisabled();
  await page.keyboard.press("Escape");

  // On the Outbox, Brock (lucky with Misty) is highlighted and Ash isn't, until switched off.
  await page.goto("/outbox");
  const brock = page.getByRole("region", { name: "Brock" });
  const ash = page.getByRole("region", { name: "Ash" });
  await expect(brock).toHaveAttribute("title", "Lucky friends with Misty");
  await expect(ash).not.toHaveAttribute("title");
  const lucky = page.getByRole("button", { name: "Lucky with Main:" });
  await lucky.click();
  await expect(page.getByRole("menuitem", { name: "Highlight" })).toHaveAccessibleName(
    "Highlight (on)",
  );
  await page.getByRole("menuitem", { name: "Highlight" }).click();
  await expect(brock).not.toHaveAttribute("title");

  // Show Only: Brock stays, Ash and Misty herself go.
  await lucky.click();
  await page.getByRole("menuitem", { name: "Show Only" }).click();
  await expect(brock).toBeVisible();
  await expect(ash).toBeHidden();
  await expect(page.getByRole("region", { name: "Misty" })).toBeHidden();
  await lucky.click();
  await page.getByRole("menuitem", { name: "Show Only" }).click();
  await expect(ash).toBeVisible();

  // Favorites Only keeps the starred account.
  await page.getByRole("button", { name: "Favorites Only" }).click();
  await expect(page.getByRole("region", { name: "Misty" })).toBeVisible();
  await expect(brock).toBeHidden();
});
