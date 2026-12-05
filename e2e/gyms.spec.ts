import { expect, test } from "@playwright/test";
import { slowNextOperation } from "./slow-operation";

// The Gyms page: add a gym from a Maps link (short links explained), copy its coordinates, add it
// to a whole group from Copy From, edit one, and remove one with Undo.

const CN_TOWER =
  "https://www.google.com/maps/place/CN+Tower/@43.6425662,-79.3892455,17z/data=" +
  "!3m1!4b1!4m6!3m5!1s0x882b34d68bf33a9b:0x15edd8c4de1c7581!8m2!3d43.6425662!4d-79.3870568";

test("add, copy, add to a group, edit and remove gyms", async ({ page, context }, testInfo) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/signin?next=%2Fgyms");
  await page
    .getByLabel("Dev Email")
    // The project name too: desktop and phone can start in the same millisecond.
    .fill(`gyms-${testInfo.project.name}-${Date.now()}@example.test`);
  await page.getByRole("button", { name: "Sign In (Dev)" }).click();
  await expect(page.getByText("Add an account first")).toBeVisible();

  const api = async (query: string, variables: object) => {
    const res = await page.request.post("/api/graphql", { data: { query, variables } });
    expect(res.ok()).toBe(true);
    return (await res.json()).data;
  };
  const made = await api(
    `mutation ($name: String!, $group: String) {
      createAccount(input: { name: $name }, newGroupName: $group) { groups { id } }
    }`,
    { name: "Ash", group: "Raid Team" },
  );
  const groupId = made.createAccount.groups[0].id;
  await api(
    `mutation ($name: String!, $groupId: ID) { createAccount(input: { name: $name }, groupId: $groupId) { id } }`,
    { name: "Misty", groupId },
  );
  await api(`mutation ($name: String!) { createAccount(input: { name: $name }) { id } }`, {
    name: "Brock",
  });
  await page.reload();
  const count = page.getByRole("status").filter({ hasText: /gyms?$/ });
  await expect(count).toHaveText("0 gyms");

  // A short link is explained; a full place link gives the coordinates and the name.
  await page.getByRole("button", { name: "Add Gym to Ash" }).click();
  let dialog = page.getByRole("dialog", { name: "Add Gym to Ash" });
  const location = dialog.getByLabel("Coordinates or Google Maps Link");
  await location.fill("https://maps.app.goo.gl/AbCdEf123");
  await expect(dialog.getByText("Short links don't include the coordinates.")).toBeVisible();
  await location.fill(CN_TOWER);
  await expect(dialog.getByText("Coordinates: 43.642566, -79.387057")).toBeVisible();
  await expect(dialog.getByLabel("Gym Name")).toHaveValue("CN Tower");
  await dialog.getByRole("button", { name: "Add" }).click();
  await expect(dialog).toBeHidden();

  const ashGyms = page.getByRole("list", { name: "Ash's gyms" });
  const tower = ashGyms.getByRole("listitem", { name: "CN Tower" });
  await expect(tower).toContainText("43.642566, -79.387057");
  await expect(tower).toContainText(/Added .*\(0:00:0\d\)/);
  await expect(count).toHaveText("1 gym");

  // Copy puts only the coordinates on the clipboard.
  await tower.getByRole("button", { name: "Copy coordinates of CN Tower" }).click();
  await expect(tower.getByRole("button", { name: "Copied" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("43.642566, -79.387057");

  // The group's +, copying the gym from Ash: Ash is skipped, Misty gets it.
  await page.getByRole("button", { name: "Add Gym to the Raid Team Group" }).click();
  dialog = page.getByRole("dialog", { name: "Add Gym to Raid Team" });
  await expect(dialog.getByText("Adds it to each of the 2 accounts in Raid Team.")).toBeVisible();
  await dialog
    .getByLabel("Copy From")
    .selectOption({ label: "CN Tower · 43.642566, -79.387057 (Ash)" });
  await expect(dialog.getByLabel("Gym Name")).toHaveValue("CN Tower");
  await expect(dialog.getByText("Ash already has it and will be skipped.")).toBeVisible();
  await dialog.getByRole("button", { name: "Add" }).click();
  await expect(dialog).toBeHidden();
  const mistyGyms = page.getByRole("list", { name: "Misty's gyms" });
  await expect(mistyGyms.getByRole("listitem", { name: "CN Tower" })).toBeVisible();
  await expect(count).toHaveText("2 gyms");

  // Plain coordinates, then an edit.
  await page.getByRole("button", { name: "Add Gym to Brock" }).click();
  dialog = page.getByRole("dialog", { name: "Add Gym to Brock" });
  await dialog.getByLabel("Coordinates or Google Maps Link").fill("40.7128, -74.006");
  await dialog.getByRole("button", { name: "Add" }).click();
  const brockGyms = page.getByRole("list", { name: "Brock's gyms" });
  await brockGyms.getByRole("button", { name: "Edit 40.7128, -74.006" }).click();
  dialog = page.getByRole("dialog", { name: "Edit Gym" });
  await expect(dialog.getByLabel("Coordinates or Google Maps Link")).toHaveValue(
    "40.7128, -74.006",
  );
  await dialog.getByLabel("Gym Name").fill("Statue");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
  await expect(brockGyms.getByRole("listitem", { name: "Statue" })).toContainText(
    "40.7128, -74.006",
  );

  // Remove with Undo, pressed before the removal's answer comes back.
  const removalAnswered = await slowNextOperation(page, "DeleteGym");
  await mistyGyms.getByRole("button", { name: "Remove CN Tower" }).click();
  await expect(mistyGyms.getByRole("listitem", { name: "CN Tower" })).toBeHidden();
  const undoBar = page.getByRole("status").filter({ hasText: "Removed CN Tower from Misty." });
  await undoBar.getByRole("button", { name: "Undo" }).click();
  await removalAnswered();
  await expect(mistyGyms.getByRole("listitem", { name: "CN Tower" })).toBeVisible();
  await expect(count).toHaveText("3 gyms");

  // Saved.
  await page.reload();
  await expect(count).toHaveText("3 gyms");
  await expect(page.getByRole("list", { name: "Brock's gyms" })).toContainText("Statue");
});
