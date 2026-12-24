import { AsyncLocalStorage } from "node:async_hooks";
import { headers } from "next/headers";
import { after } from "next/server";
import { pageQueries, type PageData } from "../client/page-queries";
import type { SignedInUser } from "./auth/session";
import { runQueries } from "./graphql/run-queries";
import { outsideRender } from "./outside-render";

/**
 * Starts loading the data of the page at `path`, to send right behind it in the same response, so
 * the browser doesn't have to come back for it (and show Loading meanwhile). The page itself
 * doesn't wait for it. Only for a page the browser loads from scratch. Going from page to page
 * inside the app gets null: the browser keeps what it has loaded, which can be newer (an edit
 * still being saved), and asks for the rest itself.
 */
export async function loadPageData(user: SignedInUser, path: string): Promise<PageData | null> {
  // Set by the browser: "document" for a page load, "empty" for the app's own requests.
  if ((await headers()).get("sec-fetch-dest") !== "document") return null;
  const { hiddenSections } = user;
  const inThisRequest = AsyncLocalStorage.snapshot();
  const answers = outsideRender(() =>
    runQueries(user.id, pageQueries(path, hiddenSections), {
      // Keeps the function running after the response, e.g. to refresh an old Pokémon list.
      runLater: (task) => inThisRequest(() => after(task)),
    }),
  );
  return { path, hiddenSections, answers };
}
