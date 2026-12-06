import { expect, test } from "@playwright/test";
import { openTab } from "./tabs";

// The Lucky Chart's Table view: a grid on desktop, one account's list on phones. Both use the same
// toggle buttons ("Ash and Misty"), so these tests run unchanged on both projects. The Cards view
// is the same on both.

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

  // Search picks rows; every account stays a column (on phones, a friend in the list).
  const search = page.getByRole("combobox", { name: "Search" });
  await search.fill("mis");
  await page
    .getByRole("listbox", { name: "Suggestions" })
    .getByRole("option", { name: /^Misty/ })
    .click();
  await expect(page.getByRole("button", { name: "Misty and Brock", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /^(Ash|Brock) and / })).toHaveCount(0);
  await page.getByRole("button", { name: "Clear Search" }).click();
  if (isMobile)
    await expect(page.getByLabel("Account", { exact: true }).locator("option")).toHaveCount(3);
  else await expect(page.getByRole("button", { name: "Brock and Ash", exact: true })).toBeVisible();

  // A Lucky note shows in the Accounts tab's feed, linked back here.
  await page.getByRole("button", { name: "Lucky notes for Misty" }).click();
  const dialog = page.getByRole("dialog", { name: "Misty Notes · Lucky Chart" });
  await dialog.getByLabel("New Note").fill("Trade the shiny once lucky again");
  await dialog.getByRole("button", { name: "Add Note" }).click();
  await expect(dialog.getByRole("listitem")).toHaveCount(1);
  await dialog.getByRole("button", { name: "Exit" }).click();

  await openTab(page, "Accounts");
  const feed = page.getByRole("list", { name: "Notes feed" });
  await expect(feed.getByRole("listitem")).toHaveText([/Misty.*Lucky Chart.*Trade the shiny/]);
  await feed.getByRole("link", { name: "Lucky Chart" }).click();
  await expect(page).toHaveURL(/\/lucky\/[0-9a-f]{24}$/);
});

test("drag a row to reorder, saved as the Lucky Order", async ({ page, isMobile }) => {
  test.skip(isMobile, "Phones show one account at a time, with no table to drag.");
  await page.goto("/signin?next=%2Flucky");
  await page.getByLabel("Dev Email").fill(`lucky-drag-${Date.now()}@example.test`);
  await page.getByRole("button", { name: "Sign In (Dev)" }).click();
  await expect(page.getByText("Add at least two accounts")).toBeVisible();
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

  const rowNames = () =>
    page.getByRole("rowheader").evaluateAll((cells) => cells.map((c) => c.textContent?.trim()));
  await expect(page.getByLabel("Sort By")).toHaveValue("general");
  await expect.poll(rowNames).toEqual(["Ash", "Misty", "Brock"]);

  // Pick up Brock with the keyboard, move up twice, drop: the page switches to its own order.
  const announcement = page.locator("[role=status][aria-live=assertive]");
  await page.getByRole("button", { name: "Drag Brock" }).focus();
  await page.keyboard.press("Space");
  await expect(announcement).toContainText("Brock");
  await page.keyboard.press("ArrowUp");
  await expect(announcement).toHaveText("Brock moved to position 2 of 3.");
  await page.keyboard.press("ArrowUp");
  await expect(announcement).toHaveText("Brock moved to position 1 of 3.");
  await page.keyboard.press("Space");
  await expect(page.getByLabel("Sort By")).toHaveValue("own");
  await expect.poll(rowNames).toEqual(["Brock", "Ash", "Misty"]);

  // Saved; General's order is unchanged.
  await page.reload();
  await expect.poll(rowNames).toEqual(["Brock", "Ash", "Misty"]);
  await page.getByLabel("Sort By").selectOption("general");
  await expect.poll(rowNames).toEqual(["Ash", "Misty", "Brock"]);
});

test("Cards view lists each account's lucky friends, once each with Hide duplicates", async ({
  page,
}) => {
  await page.goto("/signin?next=%2Flucky");
  await page.getByLabel("Dev Email").fill(`lucky-cards-${Date.now()}@example.test`);
  await page.getByRole("button", { name: "Sign In (Dev)" }).click();
  await expect(page.getByText("Add at least two accounts")).toBeVisible();
  const ids: Record<string, string> = {};
  for (const name of ["Ash", "Misty", "Brock"]) {
    const res = await page.request.post("/api/graphql", {
      data: {
        query: `mutation ($name: String!) { createAccount(input: { name: $name }) { id accounts { id name } } }`,
        variables: { name },
      },
    });
    const body = await res.json();
    for (const a of body.data.createAccount.accounts) ids[a.name] = a.id;
  }
  for (const [a, b] of [
    ["Ash", "Misty"],
    ["Misty", "Brock"],
  ]) {
    const res = await page.request.post("/api/graphql", {
      data: {
        query: `mutation ($a: ID!, $b: ID!) { setLucky(accountId: $a, otherAccountId: $b, lucky: true) { id } }`,
        variables: { a: ids[a], b: ids[b] },
      },
    });
    expect(res.ok()).toBe(true);
  }
  await page.reload();
  await page.getByRole("button", { name: "Cards" }).click();

  const friends = (name: string) => page.getByRole("list", { name: `${name}'s lucky friends` });
  await expect(friends("Ash").getByRole("listitem")).toHaveText(["Misty"]);
  await expect(friends("Misty").getByRole("listitem")).toHaveText(["Ash", "Brock"]);
  await expect(friends("Brock").getByRole("listitem")).toHaveText(["Misty"]);

  // Each pair once, on the earlier card; Brock has nothing left, so his card goes.
  await page.getByLabel("Hide duplicates").check();
  await expect(friends("Ash").getByRole("listitem")).toHaveText(["Misty"]);
  await expect(friends("Misty").getByRole("listitem")).toHaveText(["Brock"]);
  await expect(page.getByRole("listitem", { name: "Brock" })).toHaveCount(0);

  // Remove a pair from its card.
  await page.getByRole("button", { name: "Remove Misty and Brock as lucky friends" }).click();
  await expect(page.getByText("1 lucky pair", { exact: true })).toBeVisible();
  await page.getByLabel("Hide duplicates").uncheck();
  await expect(friends("Misty").getByRole("listitem")).toHaveText(["Ash"]);
  await expect(page.getByRole("listitem", { name: "Brock" })).toContainText(
    "No lucky friends yet.",
  );

  // The view is remembered.
  await page.reload();
  await expect(page.getByRole("button", { name: "Cards" })).toHaveAttribute("aria-pressed", "true");
});

test("an account's page shows its Wishlist and its lucky friends'", async ({ page }) => {
  await page.goto("/signin?next=%2Flucky");
  await page.getByLabel("Dev Email").fill(`lucky-friends-${Date.now()}@example.test`);
  await page.getByRole("button", { name: "Sign In (Dev)" }).click();
  await expect(page.getByText("Add at least two accounts")).toBeVisible();
  const gql = async (query: string, variables: Record<string, unknown> = {}) => {
    const res = await page.request.post("/api/graphql", { data: { query, variables } });
    expect(res.ok()).toBe(true);
    return (await res.json()).data;
  };
  const ids: Record<string, string> = {};
  for (const name of ["Ash", "Misty", "Brock"]) {
    const data = await gql(
      `mutation ($name: String!) { createAccount(input: { name: $name }) { accounts { id name } } }`,
      { name },
    );
    for (const a of data.createAccount.accounts) ids[a.name] = a.id;
  }
  await gql(
    `mutation ($a: ID!, $b: ID!) { setLucky(accountId: $a, otherAccountId: $b, lucky: true) { id } }`,
    {
      a: ids.Ash,
      b: ids.Misty,
    },
  );
  // The first read adds the default Wishlist columns; Misty has all but the first.
  const { me } = await gql(`{ me { wishlistColumns { id } } }`);
  for (const column of me.wishlistColumns.slice(1)) {
    await gql(
      `mutation ($a: ID!, $c: ID!) { setWishlistSlot(accountId: $a, columnId: $c, index: 0, state: HAS) { id } }`,
      { a: ids.Misty, c: column.id },
    );
  }

  await page.goto(`/lucky/${ids.Ash}`);
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { name: "Ash's Lucky Pairs" })).toBeVisible();
  await expect(main.getByText("Filtered to")).toHaveCount(0);
  await expect(
    main.getByRole("list", { name: "Ash's Wishlist" }).getByRole("listitem"),
  ).toHaveCount(me.wishlistColumns.length);
  const misty = main.getByRole("list", { name: "Misty's Wishlist" });
  await expect(misty.getByRole("listitem")).toHaveCount(1);
  await expect(main.getByRole("link", { name: "Brock" })).toHaveCount(0); // not lucky with Ash

  // Ticking off the trade on Misty's last box leaves her nothing to need.
  await misty.getByRole("button", { name: /for Misty: Needs$/ }).click();
  await expect(main.getByText("Nothing needed.")).toBeVisible();

  // Cards show the same; the name opens Misty's own page.
  await page.getByRole("button", { name: "Cards" }).click();
  await expect(main.getByRole("listitem", { name: "Misty" })).toContainText("Nothing needed.");
  await main.getByRole("link", { name: "Misty" }).click();
  await expect(page).toHaveURL(new RegExp(`/lucky/${ids.Misty}$`));
  await expect(main.getByRole("listitem", { name: "Ash" })).toBeVisible();

  // × unmarks the pair.
  await page.getByRole("button", { name: "Remove Misty and Ash as lucky friends" }).click();
  await expect(main.getByText("No lucky friends yet")).toBeVisible();

  // The small button goes back to the whole chart.
  await main.getByRole("link", { name: "Lucky Chart", exact: true }).click();
  await expect(page).toHaveURL(/\/lucky$/);
});
