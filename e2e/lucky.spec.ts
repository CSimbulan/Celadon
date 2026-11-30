import { expect, test } from "@playwright/test";

// The Lucky Chart: a grid on desktop, one account's list on phones. Both use the same toggle
// buttons ("Ash and Misty"), so this test runs unchanged on both projects.

test("mark pairs lucky, see them from both sides, and add a Lucky note", async ({
  page,
  isMobile,
}) => {
  await page.goto("/signin?next=%2Flucky");
  await page.getByLabel("Dev Email").fill(`lucky-${Date.now()}@example.test`);
  await page.getByRole("button", { name: "Sign In (Dev)" }).click();
  await expect(page.getByText("Add at least two accounts")).toBeVisible();

  // Add three accounts through the app's own API.
  for (const name of ["Ash", "Misty", "Brock"]) {
    const res = await page.request.post("/api/graphql", {
      data: {
        query: `mutation ($name: String!) { createAccount(input: { name: $name }) { id } }`,
        variables: { name },
      },
    });
    expect(res.ok()).toBe(true);
  }
  await page.reload();
  await expect(page.getByText("0 lucky pairs")).toBeVisible();

  const pair = page.getByRole("button", { name: "Ash and Misty", exact: true });
  await expect(pair).toHaveAttribute("aria-pressed", "false");
  await pair.click();
  await expect(pair).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Ash and Brock", exact: true }).click();
  await expect(page.getByText("2 lucky pairs")).toBeVisible();

  // Saved, and the same pair from Misty's side.
  await page.reload();
  await expect(page.getByText("2 lucky pairs")).toBeVisible();
  if (isMobile)
    await page.getByLabel("Account", { exact: true }).selectOption({ label: "Misty (1 lucky)" });
  await expect(page.getByRole("button", { name: "Misty and Ash", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByRole("button", { name: "Misty and Brock", exact: true })).toHaveAttribute(
    "aria-pressed",
    "false",
  );

  // After the lucky trade, untick it.
  await page.getByRole("button", { name: "Misty and Ash", exact: true }).click();
  await expect(page.getByText("1 lucky pair", { exact: true })).toBeVisible();

  // A Lucky note shows in the General tab's feed, linked back here.
  await page.getByRole("button", { name: "Lucky notes for Misty" }).click();
  const dialog = page.getByRole("dialog", { name: "Misty Notes · Lucky Chart" });
  await dialog.getByLabel("New Note").fill("Trade the shiny once lucky again");
  await dialog.getByRole("button", { name: "Add Note" }).click();
  await expect(dialog.getByRole("listitem")).toHaveCount(1);
  await dialog.getByRole("button", { name: "Exit" }).click();

  await page.getByRole("link", { name: "General" }).click();
  const feed = page.getByRole("list", { name: "Notes feed" });
  await expect(feed.getByRole("listitem")).toHaveText([/Misty.*Lucky Chart.*Trade the shiny/]);
  await feed.getByRole("link", { name: "Lucky Chart" }).click();
  await expect(page).toHaveURL(/\/lucky$/);
});
