"use client";

import { ApolloProvider } from "@apollo/client/react";
import { useMemo, type ReactNode } from "react";
import { getApolloClient } from "../apollo/client";

/** Client-side providers for signed-in pages: one Apollo client per signed-in user. */
export function Providers({ userId, children }: { userId: string; children: ReactNode }) {
  const client = useMemo(() => getApolloClient(userId), [userId]);
  return <ApolloProvider client={client}>{children}</ApolloProvider>;
}
