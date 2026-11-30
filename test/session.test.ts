import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { logAuthError, resetAuthLog } from "../src/server/auth/log";
import { connectDb } from "../src/server/db/connect";
import { UserModel } from "../src/server/db/models";

// What a session cookie is worth when its user isn't in this database (another database
// locally, or a deleted account): the pages that send signed-in people away must not, or they
// bounce back and forth with requireUser.

const session = vi.hoisted(() => ({ current: null as { user: { id: string } } | null }));
vi.mock("../src/server/auth/config", () => ({ auth: async () => session.current }));

const { signedInUserId } = await import("../src/server/auth/session");

let mongo: MongoMemoryServer;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongo.getUri("celadon-session-test");
  await connectDb(process.env.MONGODB_URI);
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

afterEach(() => {
  session.current = null;
  vi.restoreAllMocks();
  resetAuthLog();
});

describe("signedInUserId", () => {
  it("is the user's id when they exist here", async () => {
    const user = await UserModel.create({ email: "ann@example.com", name: "Ann" });
    session.current = { user: { id: user._id.toString() } };
    expect(await signedInUserId()).toBe(user._id.toString());
  });

  it("is null for a session whose user isn't in this database, or a malformed id", async () => {
    session.current = { user: { id: new mongoose.Types.ObjectId().toString() } };
    expect(await signedInUserId()).toBeNull();
    session.current = { user: { id: "dev@example.com" } };
    expect(await signedInUserId()).toBeNull();
    session.current = null;
    expect(await signedInUserId()).toBeNull();
  });
});

describe("logAuthError", () => {
  it("mentions an unreadable cookie once, briefly", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const stale = Object.assign(new Error("no matching decryption secret"), {
      type: "JWTSessionError",
    });
    logAuthError(stale);
    logAuthError(stale);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]![0]).toMatch(/Sign in again/);
    expect(error).not.toHaveBeenCalled();
  });

  it("still logs every other error", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    logAuthError(Object.assign(new Error("boom", { cause: "why" }), { name: "MissingSecret" }));
    expect(error).toHaveBeenCalledWith("[auth][error] MissingSecret: boom");
    expect(error).toHaveBeenCalledWith("[auth][cause]:", "why");
  });
});
