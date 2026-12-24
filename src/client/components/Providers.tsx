"use client";

import { ApolloProvider } from "@apollo/client/react";
import { useEffect, useMemo, useSyncExternalStore, type ReactNode } from "react";
import { getApolloClient, makeWaitingClient, preparePage } from "../apollo/client";
import type { PageData } from "../page-queries";

const never = () => () => {};

/** False on the server and in the first browser render of a page load, then true. */
const useStarted = () =>
  useSyncExternalStore(
    never,
    () => true,
    () => false,
  );

/** The path a click goes to within this site, or null (another site, a new tab, a download…). */
function clickedPath(event: MouseEvent): string | null {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
    return null;
  }
  const link = event.target instanceof Element ? event.target.closest("a") : null;
  if (!link?.href || link.origin !== window.location.origin || link.download) return null;
  return link.target && link.target !== "_self" ? null : link.pathname;
}

/**
 * Client-side providers for signed-in pages: one Apollo client per signed-in user, whose first
 * questions are answered by what the server sends right behind the page (`pageData`).
 *
 * The page is still rendered in its loading state on the server, and shows its data once it runs
 * in the browser. What it shows depends on the device (the time zone, saved sorting and views),
 * and nothing on it would react to a click before then anyway.
 */
export function Providers({
  userId,
  pageData,
  children,
}: {
  userId: string;
  pageData: PageData | null;
  children: ReactNode;
}) {
  const started = useStarted();
  const client = useMemo(
    () => (started ? getApolloClient(userId, pageData) : makeWaitingClient()),
    [started, userId, pageData],
  );

  // Clicking a link starts loading the next page's data at once, while the page itself is fetched.
  useEffect(() => {
    if (!started) return;
    const onClick = (event: MouseEvent) => {
      const path = clickedPath(event);
      if (path) preparePage(client, path);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [started, client]);

  return <ApolloProvider client={client}>{children}</ApolloProvider>;
}
