import { expect, test } from "@playwright/test";
import { openTab } from "./tabs";

// The Unown tracker: a grid on desktop, one account's letters on phones. Both name each letter's
// button the same way ("Unown A for Ash"), so this test runs unchanged on both projects.

test("mark letters per kind, see them in Any, and add an Unown note", async ({
  page,
  isMobile,
}, testInfo) => {
  await page.goto("/signin?next=%2Funown");
  await page
    .getByLabel("Dev Email")
    // The project name too: desktop and phone can start in the same millisecond.
    .fill(`unown-${testInfo.project.name}-${Date.now()}@example.test`);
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
  const status = page.getByRole("status").filter({ hasText: "Missing" });
  await expect(status).toHaveText("Missing in any form: Ash 28, Misty 28");

  // Search picks accounts.
  const search = page.getByRole("combobox", { name: "Search" });
  await search.fill("zzz");
  await expect(page.getByText("Nothing matches. Try another search.")).toBeVisible();
  await search.fill("mis");
  await page
    .getByRole("listbox", { name: "Suggestions" })
    .getByRole("option", { name: /^Misty/ })
    .click();
  await expect(status).toHaveText("Missing in any form: Misty 28");
  await page.getByRole("button", { name: "Clear Search" }).click();
  await expect(status).toHaveText("Missing in any form: Ash 28, Misty 28");

  // Shiny view: tapping marks and unmarks a shiny letter.
  const view = (label: string) =>
    page.locator("label").filter({ hasText: new RegExp(`^${label}$`) });
  await view("Shiny").click();
  const shinyA = page.getByRole("button", { name: "Unown A for Ash", exact: true });
  await shinyA.click();
  await expect(shinyA).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Unown ? for Ash", exact: true }).click();
  await expect(status).toHaveText("Missing Shiny: Ash 26, Misty 28");

  // Normal is kept apart.
  await view("Normal").click();
  await expect(shinyA).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("button", { name: "Unown ! for Ash", exact: true }).click();
  await expect(status).toHaveText("Missing Normal: Ash 27, Misty 28");

  // Any: a letter counts in any form; tapping opens every kind.
  await view("Any").click();
  await expect(status).toHaveText("Missing in any form: Ash 25, Misty 28");
  await page.getByRole("button", { name: "Unown A for Ash", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Ash · Unown A" });
  await expect(dialog.getByRole("button", { name: "Shiny" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await dialog.getByRole("button", { name: "XXL" }).click();
  await dialog.getByRole("button", { name: "Shiny" }).click();
  await expect(dialog.getByRole("button", { name: "XXL" })).toHaveAttribute("aria-pressed", "true");
  await dialog.getByRole("button", { name: "Exit" }).click();
  // A is still had (as XXL).
  await expect(status).toHaveText("Missing in any form: Ash 25, Misty 28");

  // Saved.
  await page.reload();
  await expect(status).toHaveText("Missing in any form: Ash 25, Misty 28");
  await view("XXL").click();
  await expect(status).toHaveText("Missing XXL: Ash 27, Misty 28");

  // An Unown note shows in the Accounts tab's feed, linked back here.
  if (isMobile)
    await page.getByLabel("Account", { exact: true }).selectOption({ label: "Misty (28 missing)" });
  await page.getByRole("button", { name: "Unown notes for Misty" }).click();
  const notes = page.getByRole("dialog", { name: "Misty Notes · Unown" });
  await notes.getByLabel("New Note").fill("Unown event this weekend");
  await notes.getByRole("button", { name: "Add Note" }).click();
  await expect(notes.getByRole("listitem")).toHaveCount(1);
  await notes.getByRole("button", { name: "Exit" }).click();

  await openTab(page, "Accounts");
  const feed = page.getByRole("list", { name: "Notes feed" });
  await expect(feed.getByRole("listitem")).toHaveText([/Misty.*Unown.*event this weekend/]);
  await feed.getByRole("link", { name: "Unown" }).click();
  await expect(page).toHaveURL(/\/unown\/[0-9a-f]{24}$/);
});
