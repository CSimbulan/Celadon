import { expect, test } from "@playwright/test";

// Every signed-in page has a "?" (named "Help") at the top right of its heading that opens
// "About <page>". Dialogs have one in their title bar; its help opens over the dialog and closes
// on its own, leaving whatever was typed in the dialog alone.

test("every page's Help opens its About dialog", async ({ page }, testInfo) => {
  await page.goto("/signin?next=%2Fhome");
  await page
    .getByLabel("Dev Email")
    .fill(`help-${testInfo.project.name}-${Date.now()}@example.test`);
  await page.getByRole("button", { name: "Sign In (Dev)" }).click();
  await expect(page.getByRole("heading", { name: "Home", level: 1 })).toBeVisible();

  const res = await page.request.post("/api/graphql", {
    data: { query: `mutation { createAccount(input: { name: "Ash" }) { accounts { id } } }` },
  });
  expect(res.ok()).toBe(true);
  const accountId: string = (await res.json()).data.createAccount.accounts[0].id;

  const pages: [path: string, heading: string, about: string][] = [
    ["/home", "Home", "About Home"],
    ["/accounts", "Accounts", "About Accounts"],
    ["/lucky", "Lucky Chart", "About Lucky Chart"],
    [`/lucky/${accountId}`, "Ash's Lucky Pairs", "About Lucky Pairs"],
    ["/battle", "Battle Parties", "About Battle Parties"],
    ["/battle/fire", "Fire Parties", "About Fire Parties"],
    ["/outbox", "Outbox", "About Outbox"],
    ["/outbox/bulk", "Bulk Outbox", "About Bulk Outbox"],
    ["/wishlist", "Wishlist", "About Wishlist"],
    ["/unown", "Unown", "About Unown"],
    ["/medals", "Medals", "About Medals"],
    ["/gyms", "Gyms", "About Gyms"],
    ["/tools", "Tools", "About Tools"],
    ["/tools/risingstar", "Rising Star Tracker", "About Rising Star Tracker"],
    ["/tags", "Tags", "About Tags"],
    ["/settings", "Settings", "About Settings"],
    ["/feedback", "Send Feedback", "About Send Feedback"],
  ];

  for (const [path, heading, about] of pages) {
    await page.goto(path);
    const h1 = page.getByRole("heading", { level: 1 });
    await expect(h1).toContainText(heading);
    const help = page.getByRole("button", { name: "Help", exact: true });
    await expect(help).toHaveCount(1);

    // Top right of the heading row (the button's parent), whatever sits above or below the h1.
    const [helpBox, rowBox] = [await help.boundingBox(), await help.locator("..").boundingBox()];
    expect(helpBox && rowBox, path).toBeTruthy();
    expect(Math.abs(helpBox!.y - rowBox!.y), path).toBeLessThan(8);
    expect(rowBox!.x + rowBox!.width - (helpBox!.x + helpBox!.width), path).toBeLessThan(1);
    expect(helpBox!.x + helpBox!.width, path).toBeLessThanOrEqual(page.viewportSize()!.width);

    await help.click();
    const dialog = page.getByRole("dialog", { name: about, exact: true });
    await expect(dialog.getByRole("heading", { name: about }), path).toBeVisible();
    await dialog.getByRole("button", { name: "Exit" }).click();
    await expect(dialog, path).toBeHidden();
  }
});

test("a dialog's Help opens over it and closes on its own", async ({ page }, testInfo) => {
  await page.goto("/signin?next=%2Faccounts");
  await page
    .getByLabel("Dev Email")
    .fill(`help-dialog-${testInfo.project.name}-${Date.now()}@example.test`);
  await page.getByRole("button", { name: "Sign In (Dev)" }).click();

  await page.getByRole("button", { name: "Add Account" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Add Account", exact: true });
  await dialog.getByLabel("Name").fill("Brock");

  await dialog.getByRole("button", { name: "Help", exact: true }).click();
  const about = page.getByRole("dialog", { name: "About Add Account", exact: true });
  await expect(about.getByRole("heading", { name: "About Add Account" })).toBeVisible();
  await expect(about.getByRole("heading", { name: "Fields" })).toBeVisible();

  // Escape closes only the help: the draft stays and nothing asks to discard it.
  await page.keyboard.press("Escape");
  await expect(about).toBeHidden();
  await expect(dialog.getByRole("heading", { name: "Add Account" })).toBeVisible();
  await expect(dialog.getByLabel("Name")).toHaveValue("Brock");
  await expect(page.getByRole("dialog", { name: "Discard Changes?" })).toHaveCount(0);

  // Its Exit button does the same.
  await dialog.getByRole("button", { name: "Help", exact: true }).click();
  await about.getByRole("button", { name: "Exit" }).click();
  await expect(about).toBeHidden();
  await expect(dialog.getByLabel("Name")).toHaveValue("Brock");
});
