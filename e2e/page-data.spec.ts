import { expect, test, type Page } from "@playwright/test";
import { openTab } from "./tabs";

// A page loads with its data, so it doesn't ask the API again and show Loading meanwhile; going
// from tab to tab keeps edits that were just made, and nobody sees the previous person's data.

const signIn = async (page: Page, email: string, next: string) => {
  await page.goto(`/signin?next=${encodeURIComponent(next)}`);
  await page.getByLabel("Dev Email").fill(email);
  await page.getByRole("button", { name: "Sign In (Dev)" }).click();
  await page.waitForURL(`**${next}`);
};

test("pages load with their data, and edits survive a quick change of tab", async ({
  page,
}, testInfo) => {
  const email = (who: string) =>
    `page-data-${who}-${testInfo.project.name}-${Date.now()}@example.test`;
  const problems: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error" && /hydrat|did not match/i.test(message.text())) {
      problems.push(message.text());
    }
  });
  await signIn(page, email("ann"), "/accounts");
  await expect(page.getByText("No accounts yet")).toBeVisible();
  for (const name of ["Ash", "Misty"]) {
    const res = await page.request.post("/api/graphql", {
      data: {
        query: `mutation ($name: String!) { createAccount(input: { name: $name }) { id } }`,
        variables: { name },
      },
    });
    expect(res.ok()).toBe(true);
  }

  const asked: string[] = [];
  page.on("request", (request) => {
    if (!request.url().includes("/api/graphql")) return;
    asked.push((request.postDataJSON() as { operationName: string }).operationName);
  });
  for (const [path, heading] of [
    ["/home", "Home"],
    ["/gyms", "Gyms"],
    ["/accounts", "Accounts"],
  ] as const) {
    // Again if need be: a page does ask the API when the server took over 3 seconds to load its
    // data, which happens on a busy test machine.
    await expect(async () => {
      asked.length = 0;
      await page.goto(path);
      await expect(page.getByRole("heading", { name: heading, level: 1 })).toBeVisible();
      await expect(page.getByRole("main").getByText("Misty").first()).toBeVisible();
      expect(asked).toEqual([]);
    }).toPass();
  }

  // Rename Ash while the answer is slow, and leave at once: the new name is on the next tab, and
  // still there on the way back.
  await page.route("**/api/graphql", async (route) => {
    const { operationName } = route.request().postDataJSON() as { operationName: string };
    if (operationName === "UpdateAccount") await new Promise((done) => setTimeout(done, 1000));
    await route.fallback();
  });
  await page.getByRole("button", { name: "Name for Ash: Ash. Edit" }).click();
  await page.getByRole("textbox", { name: "Name for Ash" }).fill("Gary");
  await openTab(page, "Gyms");
  await page.waitForURL("**/gyms");
  await expect(page.getByRole("main").getByText("Gary").first()).toBeVisible();
  await expect(page.getByRole("main").getByText("Ash", { exact: true })).toHaveCount(0);
  await openTab(page, "Accounts");
  await expect(page.getByRole("heading", { name: "Accounts", level: 1 })).toBeVisible();
  await expect(page.getByRole("main").getByText("Gary").first()).toBeVisible();
  await page.unroute("**/api/graphql");

  // Someone else signing in on the same page never gets Ann's data.
  await page.getByRole("button", { name: "Account Menu" }).click();
  await page.getByRole("menuitem", { name: "Sign Out" }).click();
  await page.waitForURL("**/signin");
  await signIn(page, email("bob"), "/accounts");
  await expect(page.getByRole("heading", { name: "Accounts", level: 1 })).toBeVisible();
  await expect(page.getByText("Gary")).toHaveCount(0);
  expect(problems).toEqual([]);
});
