import { expect, test } from "@playwright/test";

// Email-and-password accounts on dev:memory: emails aren't sent, and the dev-only
// /api/dev/last-email endpoint hands back the last one so the test can follow its link.

test("sign up, confirm the email, sign out and sign in with the password", async ({
  page,
  request,
}) => {
  const email = `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@example.test`;
  const password = "correct horse battery";

  await page.goto("/");
  await page.getByRole("link", { name: "Create Account" }).click();
  await page.getByLabel("Name").fill("E2E Trainer");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Create Account" }).click();

  // Signed in straight away on the dashboard, with the banner asking to confirm.
  await expect(page).toHaveURL(/\/home$/);
  await expect(page.getByRole("heading", { name: "Home", level: 1 })).toBeVisible();
  await expect(page.getByText(`Confirm your email: we sent a link to ${email}.`)).toBeVisible();
  // Send Feedback waits for a confirmed email (bots signed up with addresses they can't open).
  await page.goto("/feedback");
  await expect(page.getByText(/Confirm your email to send feedback/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Send Feedback" })).toHaveCount(0);

  const res = await request.get(`/api/dev/last-email?to=${encodeURIComponent(email)}`);
  expect(res.ok()).toBe(true);
  const { text } = (await res.json()) as { text: string };
  const link = /https?:\/\/\S+\/verify-email\?token=[\w%-]+/.exec(text)?.[0];
  expect(link).toBeTruthy();

  await page.goto(link!);
  await expect(page.getByRole("heading", { name: "Email Confirmed" })).toBeVisible();
  await page.getByRole("link", { name: "Go to Celadon" }).click();
  await expect(page).toHaveURL(/\/home$/);
  await expect(page.getByText("Confirm your email")).toHaveCount(0);
  await page.goto("/feedback");
  await expect(page.getByRole("button", { name: "Send Feedback" })).toBeVisible();

  await page.getByRole("button", { name: "Account Menu" }).click();
  await page.getByRole("menuitem", { name: "Sign Out" }).click();
  await expect(page).toHaveURL(/\/signin/);

  // A wrong password is refused; the right one signs in.
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill("wrong password");
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
  await expect(page.getByText("Wrong email or password.")).toBeVisible();
  // The email stays filled in for the next try.
  await expect(page.getByLabel("Email", { exact: true })).toHaveValue(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
  await expect(page).toHaveURL(/\/home$/);
});

test("a signed-out visit to a dashboard page signs in and comes back", async ({ page }) => {
  await page.goto("/settings");
  await expect(page).toHaveURL(/\/signin\?next=%2Fsettings$/);
  await page.getByLabel("Dev Email").fill(`dev-${Date.now()}@example.test`);
  await page.getByRole("button", { name: "Sign In (Dev)" }).click();
  await expect(page).toHaveURL(/\/settings$/);
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();

  // Signed in, the landing page goes straight to the dashboard.
  await page.goto("/");
  await expect(page).toHaveURL(/\/home$/);
});
