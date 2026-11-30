import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { GET as health } from "../src/app/api/health/route";
import { connectDb } from "../src/server/db/connect";
import { configuredSiteUrl, contactEmail, missingProductionEnv } from "../src/server/env";

let mongo: MongoMemoryServer;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongo.getUri("celadon-deploy-test");
  await connectDb(process.env.MONGODB_URI);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

const PRODUCTION = {
  NODE_ENV: "production",
  MONGODB_URI: "mongodb+srv://x",
  AUTH_SECRET: "s",
  AUTH_URL: "https://celadon.example",
  BREVO_API_KEY: "k",
  EMAIL_FROM: "Celadon <noreply@celadon.example>",
  CONTACT_EMAIL: "privacy@celadon.example",
  POKEMON_API_KEY: "p",
};

describe("production settings", () => {
  it("lists what's missing only in production", () => {
    expect(missingProductionEnv({ NODE_ENV: "development" })).toEqual([]);
    expect(missingProductionEnv(PRODUCTION)).toEqual([]);
    expect(
      missingProductionEnv({ ...PRODUCTION, BREVO_API_KEY: " ", AUTH_URL: undefined }),
    ).toEqual(["BREVO_API_KEY", "AUTH_URL"]);
    // Vercel previews have their own address, so AUTH_URL isn't needed there.
    expect(missingProductionEnv({ ...PRODUCTION, AUTH_URL: "", VERCEL_ENV: "preview" })).toEqual(
      [],
    );
  });

  it("shows the contact email, with a placeholder locally", () => {
    expect(contactEmail({ CONTACT_EMAIL: " privacy@celadon.example " })).toBe(
      "privacy@celadon.example",
    );
    expect(contactEmail({})).toBe("privacy@example.com");
  });

  it("builds emailed links from AUTH_URL, then the Vercel address", () => {
    expect(configuredSiteUrl({ AUTH_URL: "https://celadon.example/some/path" })).toBe(
      "https://celadon.example",
    );
    expect(configuredSiteUrl({ VERCEL_URL: "celadon-abc.vercel.app" })).toBe(
      "https://celadon-abc.vercel.app",
    );
    expect(configuredSiteUrl({ AUTH_URL: "not a url" })).toBeNull();
    expect(configuredSiteUrl({})).toBeNull();
  });
});

describe("/api/health", () => {
  it("is ok when settings are there and the database answers", async () => {
    const res = await health();
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual({ ok: true });
  });

  it("names missing production settings", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("AUTH_SECRET", "");
    const res = await health();
    expect(res.status).toBe(503);
    const body = (await res.json()) as { problem: string };
    expect(body.problem).toMatch(/^Missing settings: .*AUTH_SECRET/);
  });
});
