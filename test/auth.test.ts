import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  AccountError,
  changePassword,
  checkEmail,
  checkPassword,
  checkSignUp,
  currentSessionState,
  recordSignIn,
  requestPasswordEmail,
  resendVerification,
  resetPassword,
  setPassword,
  SIGN_IN_LIMIT,
  signUp,
  TooManySignInAttempts,
  updateName,
  verifyEmail,
} from "../src/server/auth/accounts";
import { connectDb } from "../src/server/db/connect";
import {
  EmailTokenModel,
  SignInFailureModel,
  UserModel,
  type UserDoc,
} from "../src/server/db/models";
import { outbox } from "../src/server/email";

// Ported from Maple Flow's auth tests (without GitHub, linking and avatars).

const BASE = "http://localhost:3000";
let mongo: MongoMemoryServer;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  // accounts.ts connects with MONGODB_URI itself.
  process.env.MONGODB_URI = mongo.getUri("celadon-auth-test");
  await connectDb(process.env.MONGODB_URI);
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

beforeEach(async () => {
  await mongoose.connection.db!.dropDatabase();
  await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));
  outbox.length = 0;
});

const userByEmail = (email: string) => UserModel.findOne({ email }).lean<UserDoc>().orFail();

/** The token in the last emailed link to `path`. */
function lastLinkToken(path: string): string {
  const email = outbox.at(-1);
  const match = email && new RegExp(`${path}\\?token=([\\w-]+)`).exec(email.text);
  if (!match) throw new Error(`No ${path} link in the last email`);
  return decodeURIComponent(match[1]);
}

/** Pretend the last emails went out over a minute ago, so another can be sent. */
const ageTokens = () =>
  // The raw collection: Mongoose won't update createdAt, which timestamps make immutable.
  EmailTokenModel.collection.updateMany(
    {},
    { $set: { createdAt: new Date(Date.now() - 120_000) } },
  );

const SIGN_UP = { name: "Ann", email: "Ann@Example.com", password: "correct horse" };

describe("signing up with email and password", () => {
  it("creates an unconfirmed account and emails a confirmation link", async () => {
    const result = await signUp(SIGN_UP, BASE);
    expect(result.status).toBe("created");
    const user = await userByEmail("ann@example.com");
    expect(user.name).toBe("Ann");
    expect(user.emailVerifiedAt).toBeNull();
    expect(user.signInMethods).toEqual(["password"]);
    expect(outbox).toHaveLength(1);
    expect(outbox[0].to).toBe("ann@example.com");
    expect(outbox[0].subject).toBe("Confirm your email for Celadon");
    expect(outbox[0].text).toContain(`${BASE}/verify-email?token=`);
    expect((await currentSessionState(user._id.toString()))?.verified).toBe(false);
    expect(user.signUpHoneypot).toBeUndefined();
  });

  it("notes a filled-in honeypot on the account, but still creates it", async () => {
    const result = await signUp(SIGN_UP, BASE, { honeypot: true });
    expect(result.status).toBe("created");
    expect((await userByEmail("ann@example.com")).signUpHoneypot).toBe(true);
    expect(outbox).toHaveLength(1);
  });

  it("confirms the email once per link", async () => {
    await signUp(SIGN_UP, BASE);
    const token = lastLinkToken("/verify-email");
    expect(await verifyEmail(token)).not.toBeNull();
    expect((await userByEmail("ann@example.com")).emailVerifiedAt).toBeInstanceOf(Date);
    expect(await verifyEmail(token)).toBeNull();
    expect(await verifyEmail("not-a-token")).toBeNull();
  });

  it("rejects bad input and taken emails", async () => {
    await expect(signUp({ ...SIGN_UP, password: "short" }, BASE)).rejects.toThrow(AccountError);
    await expect(signUp({ ...SIGN_UP, email: "nope" }, BASE)).rejects.toThrow(AccountError);
    await expect(signUp({ ...SIGN_UP, name: "  " }, BASE)).rejects.toThrow("Enter your name");
    // Plain words, not Zod's "Too big: expected string to have <=100 characters".
    expect(() => checkSignUp({ ...SIGN_UP, name: "x".repeat(101) })).toThrow(
      "Use at most 100 characters for your name",
    );
    expect(() => checkEmail("nope")).toThrow("Enter a valid email address");
    await signUp(SIGN_UP, BASE);
    await expect(signUp(SIGN_UP, BASE)).rejects.toThrow("already uses this email");
  });

  it("won't set a password on a Google account, but emails its owner a link", async () => {
    await recordSignIn("ann@example.com", "google", { name: "Ann G" });
    const result = await signUp(SIGN_UP, BASE);
    expect(result).toEqual({ status: "check-inbox", email: "sent" });
    expect((await userByEmail("ann@example.com")).passwordHash).toBeUndefined();
    expect(outbox.at(-1)!.text).toContain("/reset-password?token=");
  });

  it("limits resends to one a minute", async () => {
    await signUp(SIGN_UP, BASE);
    const { _id } = await userByEmail("ann@example.com");
    expect(await resendVerification(_id.toString(), BASE)).toBe("throttled");
    await ageTokens();
    expect(await resendVerification(_id.toString(), BASE)).toBe("sent");
    expect(outbox).toHaveLength(2);
  });
});

describe("when the email service refuses", () => {
  const realFetch = globalThis.fetch;
  beforeEach(() => {
    process.env.BREVO_API_KEY = "test-key";
    process.env.EMAIL_FROM = "Celadon <hello@example.com>";
    globalThis.fetch = (async () =>
      new Response('{"code":"unauthorized"}', { status: 401 })) as typeof fetch;
  });
  afterEach(() => {
    delete process.env.BREVO_API_KEY;
    delete process.env.EMAIL_FROM;
    globalThis.fetch = realFetch;
  });

  it("still creates the account, and Resend can try again straight away", async () => {
    const quiet = console.error;
    console.error = () => {};
    try {
      const result = await signUp(SIGN_UP, BASE);
      expect(result).toMatchObject({ status: "created", email: "failed" });
      const { _id } = await userByEmail("ann@example.com");
      // No token left behind, so Resend isn't held back by the one-a-minute limit.
      expect(await EmailTokenModel.countDocuments()).toBe(0);
      expect(await resendVerification(_id.toString(), BASE)).toBe("failed");
    } finally {
      console.error = quiet;
    }
  });
});

describe("signing in with a password", () => {
  it("accepts the right password only", async () => {
    await signUp(SIGN_UP, BASE);
    expect((await checkPassword("ANN@example.com", "correct horse"))?.email).toBe(
      "ann@example.com",
    );
    expect(await checkPassword("ann@example.com", "wrong horse")).toBeNull();
    expect(await checkPassword("bob@example.com", "correct horse")).toBeNull();
  });

  it("isn't possible for an account with no password", async () => {
    await recordSignIn("ann@example.com", "google");
    expect(await checkPassword("ann@example.com", "anything at all")).toBeNull();
  });

  const guessWrong = async (email: string, times: number) => {
    for (let i = 0; i < times; i++) expect(await checkPassword(email, `guess ${i}`)).toBeNull();
  };

  it("pauses after too many wrong passwords, even for the right one", async () => {
    await signUp(SIGN_UP, BASE);
    await guessWrong("ann@example.com", SIGN_IN_LIMIT.failures);
    await expect(checkPassword("ANN@example.com", "correct horse")).rejects.toBeInstanceOf(
      TooManySignInAttempts,
    );
    // Another email isn't affected.
    expect(await checkPassword("bob@example.com", "anything")).toBeNull();
  });

  it("counts emails with no account the same way", async () => {
    await guessWrong("nobody@example.com", SIGN_IN_LIMIT.failures);
    await expect(checkPassword("nobody@example.com", "x")).rejects.toBeInstanceOf(
      TooManySignInAttempts,
    );
  });

  it("starts over when the window ends, and after a right password", async () => {
    await signUp(SIGN_UP, BASE);
    await guessWrong("ann@example.com", SIGN_IN_LIMIT.failures);
    // The window ends (MongoDB's TTL monitor may not have removed the record yet).
    await SignInFailureModel.updateOne(
      { email: "ann@example.com" },
      { expiresAt: new Date(Date.now() - 1000) },
    );
    await guessWrong("ann@example.com", SIGN_IN_LIMIT.failures - 1);
    expect(await checkPassword("ann@example.com", "correct horse")).not.toBeNull();
    expect(await SignInFailureModel.countDocuments()).toBe(0);
  });

  it("starts over after a password reset", async () => {
    await signUp(SIGN_UP, BASE);
    await guessWrong("ann@example.com", SIGN_IN_LIMIT.failures);
    await ageTokens();
    await requestPasswordEmail("ann@example.com", BASE);
    expect(await resetPassword(lastLinkToken("/reset-password"), "brand new password")).toBe(
      "ann@example.com",
    );
    expect(await checkPassword("ann@example.com", "brand new password")).not.toBeNull();
  });
});

describe("password links", () => {
  it("say the same thing whether or not the account exists", async () => {
    await expect(requestPasswordEmail("nobody@example.com", BASE)).resolves.toBeUndefined();
    expect(outbox).toHaveLength(0);
    await expect(requestPasswordEmail("bad", BASE)).rejects.toThrow(AccountError);
  });

  it("let a Google user add a password", async () => {
    await recordSignIn("ann@example.com", "google");
    await requestPasswordEmail("ann@example.com", BASE);
    const token = lastLinkToken("/reset-password");
    expect(await resetPassword(token, "new password 1")).toBe("ann@example.com");
    const user = await userByEmail("ann@example.com");
    expect(user.signInMethods).toEqual(["google", "password"]);
    expect(await checkPassword("ann@example.com", "new password 1")).not.toBeNull();
    // The link only works once.
    expect(await resetPassword(token, "another password")).toBeNull();
  });

  it("reset a password, confirm the email and sign out other sessions", async () => {
    await signUp(SIGN_UP, BASE);
    const before = await userByEmail("ann@example.com");
    await ageTokens();
    await requestPasswordEmail("ann@example.com", BASE);
    await resetPassword(lastLinkToken("/reset-password"), "brand new pass");
    const after = await userByEmail("ann@example.com");
    expect(after.emailVerifiedAt).toBeInstanceOf(Date);
    expect(after.sessionVersion).toBe((before.sessionVersion ?? 0) + 1);
    expect(await checkPassword("ann@example.com", "correct horse")).toBeNull();
  });

  it("expire", async () => {
    await signUp(SIGN_UP, BASE);
    await ageTokens();
    await requestPasswordEmail("ann@example.com", BASE);
    await EmailTokenModel.updateMany({}, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    expect(await resetPassword(lastLinkToken("/reset-password"), "brand new pass")).toBeNull();
  });
});

describe("the Settings page", () => {
  it("changes a password with the current one, signing out other sessions", async () => {
    await signUp(SIGN_UP, BASE);
    const { _id, sessionVersion } = await userByEmail("ann@example.com");
    await expect(changePassword(_id.toString(), "wrong one!", "next password")).rejects.toThrow(
      "current password is wrong",
    );
    await changePassword(_id.toString(), "correct horse", "next password");
    expect(await checkPassword("ann@example.com", "next password")).not.toBeNull();
    expect((await userByEmail("ann@example.com")).sessionVersion).toBe((sessionVersion ?? 0) + 1);
  });

  it("counts wrong current passwords toward the sign-in lockout", async () => {
    await signUp(SIGN_UP, BASE);
    const id = (await userByEmail("ann@example.com"))._id.toString();
    for (let i = 0; i < SIGN_IN_LIMIT.failures; i++) {
      await expect(changePassword(id, `wrong ${i}!`, "next password")).rejects.toThrow(
        "current password is wrong",
      );
    }
    // Locked: even the right one is refused now, so guessing can't go on here.
    await expect(changePassword(id, "correct horse", "next password")).rejects.toThrow(
      TooManySignInAttempts,
    );
  });

  it("sets a first password for a Google user only once", async () => {
    await recordSignIn("ann@example.com", "google");
    const { _id } = await userByEmail("ann@example.com");
    await setPassword(_id.toString(), "first password");
    expect(await checkPassword("ann@example.com", "first password")).not.toBeNull();
    await expect(setPassword(_id.toString(), "second password")).rejects.toThrow(
      "already has a password",
    );
  });

  it("renames, refusing a blank name", async () => {
    await signUp(SIGN_UP, BASE);
    const { _id } = await userByEmail("ann@example.com");
    await updateName(_id.toString(), "  Ann Trainer ");
    expect((await userByEmail("ann@example.com")).name).toBe("Ann Trainer");
    await expect(updateName(_id.toString(), " ")).rejects.toThrow("Enter your name");
  });
});

describe("Google sign-ins", () => {
  it("create a confirmed account with Google's name and photo", async () => {
    const state = await recordSignIn("ann@example.com", "google", {
      name: "Ann G",
      image: "https://example.com/ann.png",
    });
    expect(state).toMatchObject({ verified: true, sv: 0 });
    const user = await userByEmail("ann@example.com");
    expect(user).toMatchObject({ name: "Ann G", image: "https://example.com/ann.png" });
  });

  it("don't overwrite a name the person changed", async () => {
    await recordSignIn("ann@example.com", "google", { name: "Ann G" });
    const { _id } = await userByEmail("ann@example.com");
    await updateName(_id.toString(), "Trainer Ann");
    await recordSignIn("ann@example.com", "google", { name: "Ann G" });
    expect((await userByEmail("ann@example.com")).name).toBe("Trainer Ann");
  });

  it("take over an unconfirmed password account: no password, sessions ended", async () => {
    // Someone signs up with Ann's email but can't confirm it...
    await signUp({ ...SIGN_UP, password: "attacker pass" }, BASE);
    const squatter = await currentSessionState(
      (await userByEmail("ann@example.com"))._id.toString(),
    );
    // ...then Ann signs in with Google.
    const ann = await recordSignIn("ann@example.com", "google", { name: "Ann" });
    expect(ann.uid).toBe(squatter!.uid);
    expect(ann.verified).toBe(true);
    expect(ann.sv).toBe(squatter!.sv + 1);
    const user = await userByEmail("ann@example.com");
    expect(user.passwordHash).toBeUndefined();
    expect(user.signInMethods).toEqual(["google"]);
    expect(await checkPassword("ann@example.com", "attacker pass")).toBeNull();
    // The squatter's confirmation link no longer works either.
    expect(await EmailTokenModel.countDocuments()).toBe(0);
  });

  it("don't touch a confirmed password account", async () => {
    await signUp(SIGN_UP, BASE);
    await verifyEmail(lastLinkToken("/verify-email"));
    const before = await userByEmail("ann@example.com");
    const state = await recordSignIn("ann@example.com", "google");
    expect(state.sv).toBe(before.sessionVersion ?? 0);
    expect(await checkPassword("ann@example.com", "correct horse")).not.toBeNull();
    expect((await userByEmail("ann@example.com")).signInMethods).toEqual(["password", "google"]);
  });
});
