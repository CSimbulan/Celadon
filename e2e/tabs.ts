import type { Page } from "@playwright/test";

/**
 * Goes to a dashboard tab from the top bar: a tab link from tablet width up, the tab dropdown on
 * phones (below Tailwind's `md`, 768px).
 */
export async function openTab(page: Page, name: string) {
  const nav = page.getByRole("navigation", { name: "Dashboard" });
  if ((page.viewportSize()?.width ?? 1280) >= 768) {
    await nav.getByRole("link", { name, exact: true }).click();
    return;
  }
  await nav.getByRole("button", { name: /^Tab/ }).click();
  await page.getByRole("menuitem", { name, exact: true }).click();
}
