import { expect, test } from "@playwright/test";

// Send Feedback on dev:memory: nothing is really sent; /api/dev/last-email hands back the email
// (found by its Reply-To, the signed-in tester) so the test can check what it says.

test("send a bug report from the account menu", async ({ page, request }) => {
  const email = `feedback-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@example.test`;

  await page.goto("/signin?next=%2Flucky");
  await page.getByLabel("Dev Email").fill(email);
  await page.getByRole("button", { name: "Sign In (Dev)" }).click();
  await expect(page).toHaveURL(/\/lucky$/);

  await page.getByRole("button", { name: "Account Menu" }).click();
  await page.getByRole("menuitem", { name: "Send Feedback" }).click();
  await expect(page).toHaveURL(/\/feedback\?from=%2Flucky$/);
  await expect(page.getByRole("heading", { name: "Send Feedback" })).toBeVisible();

  // The area comes from the page the menu was opened on; Bug Report is the default type.
  await expect(page.getByLabel("Area")).toHaveValue("Lucky Chart");
  await expect(page.getByRole("radio", { name: "Bug Report" })).toBeChecked();

  // Steps to Reproduce is only for bug reports.
  const steps = page.getByLabel("Steps to Reproduce");
  await expect(steps).toBeVisible();
  await page.getByRole("radio", { name: "Idea" }).check();
  await expect(steps).toHaveCount(0);
  await page.getByRole("radio", { name: "Bug Report" }).check();

  await page.getByLabel("Subject").fill("Pairs vanish after a reload");
  await page.getByLabel("Message").fill("I ticked a pair and it was gone after reloading.");
  await steps.fill("1. Tick a pair\n2. Reload");
  await expect(page.getByLabel(`You can reply to me at ${email}`)).toBeChecked();
  await page.getByRole("button", { name: "Send Feedback" }).click();

  await expect(page.getByText("Thanks! Your feedback was sent.")).toBeVisible();
  // The form starts over, ready for another.
  await expect(page.getByLabel("Subject")).toHaveValue("");
  await expect(page.getByLabel("Message")).toHaveValue("");

  const res = await request.get(`/api/dev/last-email?replyTo=${encodeURIComponent(email)}`);
  expect(res.ok()).toBe(true);
  const sent = (await res.json()) as { subject: string; text: string };
  expect(sent.subject).toBe("[Celadon Bug Report] Pairs vanish after a reload");
  expect(sent.text).toContain("Area: Lucky Chart");
  expect(sent.text).toContain("Steps to Reproduce:\n1. Tick a pair\n2. Reload");
  expect(sent.text).toContain("Page: /lucky");
});
