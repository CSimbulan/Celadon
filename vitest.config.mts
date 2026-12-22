import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    include: ["src/**/*.test.ts", "test/**/*.test.ts"],
    environment: "node",
    // A made-up raid rotation, so no test asks ScrapedDuck (src/server/raids).
    env: { RAID_FEED: "sample" },
    // Process Pothos and Yoga with Vite so they share our copy of graphql (otherwise they load the
    // CJS build while our code loads the ESM build, and graphql rejects types from "another realm").
    server: { deps: { inline: [/@pothos\//, /graphql-yoga/, /@envelop\//, /@graphql-tools\//] } },
    // The first run downloads a MongoDB binary for mongodb-memory-server.
    hookTimeout: 120_000,
  },
});
