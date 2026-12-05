import type { Page } from "@playwright/test";

/**
 * Delays the answer to the next GraphQL request named `operationName` (e.g. "DeleteGym") by
 * `ms`: the server does the work straight away, but the page hears back late, as on a slow
 * network. Used to press Undo before the delete's answer arrives; that late answer (the list
 * without the item) once replaced the list after Undo had put the item back.
 *
 * Returns a function that waits until the late answer has reached the page, so the test can
 * check what's shown after it.
 */
export async function slowNextOperation(page: Page, operationName: string, ms = 1500) {
  const pattern = "**/api/graphql";
  let caught = false;
  let delivered!: () => void;
  const done = new Promise<void>((resolve) => (delivered = resolve));
  await page.route(pattern, async (route) => {
    const body = route.request().postDataJSON() as { operationName?: string } | null;
    if (caught || body?.operationName !== operationName) return route.fallback();
    caught = true;
    const response = await route.fetch();
    await new Promise((resolve) => setTimeout(resolve, ms));
    await route.fulfill({ response });
    delivered();
  });
  return async () => {
    await done;
    await page.unroute(pattern);
  };
}
