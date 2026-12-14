import { after } from "next/server";
import { auth } from "@/server/auth/config";
import { createGraphQLServer } from "@/server/graphql/yoga";

const yoga = createGraphQLServer({
  endpoint: "/api/graphql",
  getUserId: async () => (await auth())?.user?.id ?? null,
  // Keeps the function running after the response, e.g. to refresh an old Pokémon list.
  runLater: (task) => after(task),
});

async function handle(request: Request) {
  return yoga.handleRequest(request, {});
}

export { handle as GET, handle as POST, handle as OPTIONS };
