import { NoSchemaIntrospectionCustomRule } from "graphql";
import { createYoga, type Plugin } from "graphql-yoga";
import { connectDb } from "../db/connect";
import type { RunLater } from "../pokemon";
import { createContext } from "./context";
import { queryLimitsRule } from "./limits";
import { schema } from "./schema";

/**
 * POSTs must be JSON (what Apollo Client sends). A web form on another site can only send
 * form-encoded or plain-text bodies without the browser asking first, so this keeps a crafted
 * form from running a mutation with someone's cookies, even where the cookie's SameSite setting
 * wouldn't stop it. GET can only run queries (Yoga refuses mutations over GET).
 */
export function isAllowedRequest(request: Request): boolean {
  if (request.method !== "POST") return true;
  const type = request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
  return type === "application/json" || type === "application/graphql-response+json";
}

function securityPlugin(production: boolean): Plugin {
  return {
    onRequestParse({ request, endResponse, fetchAPI }) {
      if (!isAllowedRequest(request)) {
        endResponse(
          new fetchAPI.Response(
            JSON.stringify({ errors: [{ message: "Send GraphQL requests as JSON" }] }),
            { status: 415, headers: { "content-type": "application/json" } },
          ),
        );
      }
    },
    onValidate({ addValidationRule }) {
      addValidationRule(queryLimitsRule);
      // The schema is public in the repository, but there's no reason to hand it out live.
      if (production) addValidationRule(NoSchemaIntrospectionCustomRule);
    },
  };
}

/**
 * Framework-agnostic Yoga server. `getUserId` resolves the caller from the request,
 * so the same server can move to a standalone Node process later.
 */
export function createGraphQLServer(options: {
  endpoint: string;
  getUserId: (request: Request) => Promise<string | null>;
  /** Runs work after the response is sent (Next's `after()`), such as refreshing Pokémon data. */
  runLater?: RunLater;
  /** Defaults to NODE_ENV === "production"; tests set it. */
  production?: boolean;
}) {
  const production = options.production ?? process.env.NODE_ENV === "production";
  return createYoga({
    schema,
    graphqlEndpoint: options.endpoint,
    graphiql: !production,
    // Only the app's own pages call the API, from the same origin, so no other site gets a CORS
    // "yes" (Yoga's default answers any origin, cookies included).
    cors: false,
    fetchAPI: { Response },
    plugins: [securityPlugin(production)],
    context: async ({ request }) => {
      await connectDb();
      return createContext(await options.getUserId(request), options.runLater);
    },
  });
}
