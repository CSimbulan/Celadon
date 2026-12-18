import { Types } from "mongoose";
import { z } from "zod";
import { connectDb } from "../db/connect";
import {
  EmailTokenModel,
  SignInFailureModel,
  UserModel,
  isEmailVerified,
  type EmailTokenDoc,
  type EmailTokenKind,
  type UserDoc,
} from "../db/models";
import { passwordEmailMessage, sendEmail, verifyEmailMessage } from "../email";
import { hashPassword, hashToken, newToken, passwordSchema, verifyPassword } from "./passwords";

// Email-and-password accounts: sign-up, confirming the email, setting and changing passwords,
// and what happens to the user record at each sign-in. Framework-free (no next/* or Auth.js), so
// tests call these directly. Ported from Maple Flow, without its GitHub sign-in, account linking
// and avatar choice.
//
// The rule that keeps accounts safe: an email only joins accounts once it's proven. A Google email
// counts only when Google has verified it; a password sign-up proves its email with the
// confirmation link; and a verified sign-in for an unconfirmed password account takes the account
// over (removing the password and signing out its sessions), so nobody can pre-register someone
// else's email.

/** A problem to show the person (wrong password, email taken...). */
export class AccountError extends Error {}

const LIFETIME: Record<EmailTokenKind, number> = {
  verify: 24 * 60 * 60 * 1000,
  password: 60 * 60 * 1000,
};
/** At most one email of each kind per user per minute. */
const RESEND_AFTER_MS = 60 * 1000;

export const emailSchema = z.email("Enter a valid email address").transform((e) => e.toLowerCase());
export const nameSchema = z
  .string()
  .trim()
  .min(1, "Enter your name")
  .max(100, "Use at most 100 characters for your name");

function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new AccountError(result.error.issues[0]?.message ?? "Invalid input");
  return result.data;
}

/**
 * A fresh link token of `kind` for the user, replacing any earlier one. Null if one was issued
 * less than a minute ago (so the link can't be used to flood an inbox).
 */
async function issueToken(userId: Types.ObjectId, kind: EmailTokenKind): Promise<string | null> {
  const recent = await EmailTokenModel.exists({
    userId,
    kind,
    createdAt: { $gt: new Date(Date.now() - RESEND_AFTER_MS) },
  });
  if (recent) return null;
  await EmailTokenModel.deleteMany({ userId, kind });
  const { token, tokenHash } = newToken();
  await EmailTokenModel.create({
    userId,
    kind,
    tokenHash,
    expiresAt: new Date(Date.now() + LIFETIME[kind]),
  });
  return token;
}

/** The live token's user, consuming the token. Null if it's unknown or expired. */
async function consumeToken(token: string, kind: EmailTokenKind): Promise<Types.ObjectId | null> {
  const doc = await EmailTokenModel.findOneAndDelete({
    tokenHash: hashToken(token),
    kind,
  }).lean<EmailTokenDoc>();
  // Expired tokens may linger until MongoDB's TTL monitor next runs.
  if (!doc || doc.expiresAt.getTime() < Date.now()) return null;
  return doc.userId;
}

const link = (baseUrl: string, path: string, token: string) =>
  `${baseUrl.replace(/\/$/, "")}${path}?token=${encodeURIComponent(token)}`;

/** How an attempt to email a link went. */
export type EmailOutcome = "sent" | "throttled" | "failed";

/**
 * Email a fresh link of `kind`. A failed send (the email service is down or refuses) is logged
 * and reported, never thrown, so it can't break sign-up; its token is dropped so the person can
 * try again straight away.
 */
async function emailLink(
  user: UserDoc,
  kind: EmailTokenKind,
  baseUrl: string,
): Promise<EmailOutcome> {
  const token = await issueToken(user._id, kind);
  if (!token) return "throttled";
  const message =
    kind === "verify"
      ? verifyEmailMessage(user.email, link(baseUrl, "/verify-email", token))
      : passwordEmailMessage(user.email, link(baseUrl, "/reset-password", token));
  try {
    await sendEmail(message);
    return "sent";
  } catch (err) {
    console.error(`[email] Couldn't send the ${kind} email:`, err);
    await EmailTokenModel.deleteMany({ userId: user._id, kind });
    return "failed";
  }
}

export type SignUpResult =
  /** A new, unconfirmed account; the confirmation email `email` says how sending went. */
  | { status: "created"; userId: string; email: EmailOutcome }
  /** The email already signs in with Google; a set-password link was emailed. */
  | { status: "check-inbox"; email: EmailOutcome };

type SignUpInput = { name: unknown; email: unknown; password: unknown };

/**
 * The sign-up fields, checked; throws an AccountError for the first one that's wrong. The sign-up
 * form checks this before counting the attempt toward its limit, so typos don't use it up.
 */
export function checkSignUp(input: SignUpInput) {
  return {
    name: parse(nameSchema, input.name),
    email: parse(emailSchema, input.email),
    password: parse(passwordSchema, input.password),
  };
}

/** The email for Forgot Password, checked (see checkSignUp). */
export function checkEmail(email: unknown): string {
  return parse(emailSchema, email);
}

/**
 * Create an email-and-password account (unconfirmed) and email it a confirmation link.
 * `honeypot`: Create Account's hidden field was filled in; noted on the user, never refused yet.
 */
export async function signUp(
  input: SignUpInput,
  baseUrl: string,
  { honeypot = false }: { honeypot?: boolean } = {},
): Promise<SignUpResult> {
  const { name, email, password } = checkSignUp(input);
  await connectDb();

  const existing = await UserModel.findOne({ email }).lean<UserDoc>();
  if (existing?.passwordHash) {
    throw new AccountError("An account already uses this email. Sign in instead.");
  }
  if (existing) {
    // Set nothing: only the owner of the email may add a password to that account.
    return { status: "check-inbox", email: await emailLink(existing, "password", baseUrl) };
  }
  const passwordHash = await hashPassword(password);
  let user: UserDoc;
  try {
    user = (
      await UserModel.create({
        email,
        name,
        passwordHash,
        emailVerifiedAt: null,
        sessionVersion: 0,
        signInMethods: ["password"],
        image: null,
        ...(honeypot ? { signUpHoneypot: true } : {}),
      })
    ).toObject() as UserDoc;
  } catch (err) {
    // Someone signed up with the same email a moment ago.
    if ((err as { code?: number }).code === 11000) {
      throw new AccountError("An account already uses this email. Sign in instead.");
    }
    throw err;
  }
  const sent = await emailLink(user, "verify", baseUrl);
  return { status: "created", userId: user._id.toString(), email: sent };
}

/** Email the confirmation link again (at most once a minute). Null if there's nothing to confirm. */
export async function resendVerification(
  userId: string,
  baseUrl: string,
): Promise<EmailOutcome | null> {
  await connectDb();
  const user = await UserModel.findById(userId).lean<UserDoc>();
  if (!user || isEmailVerified(user)) return null;
  return emailLink(user, "verify", baseUrl);
}

/** Confirm the email the link was sent to. The user's id, or null for a bad or expired link. */
export async function verifyEmail(token: string): Promise<string | null> {
  await connectDb();
  const userId = await consumeToken(token, "verify");
  if (!userId) return null;
  await UserModel.updateOne(
    { _id: userId, emailVerifiedAt: { $type: "null" } },
    { $set: { emailVerifiedAt: new Date() } },
  );
  return userId.toString();
}

/**
 * Email a set-password link if an account uses `email`. Says nothing either way, so the form
 * can't be used to find out who has an account.
 */
export async function requestPasswordEmail(email: unknown, baseUrl: string): Promise<void> {
  const address = checkEmail(email);
  await connectDb();
  const user = await UserModel.findOne({ email: address }).lean<UserDoc>();
  // A failed send is logged but not reported: the answer must not depend on whether the account
  // exists.
  if (user) await emailLink(user, "password", baseUrl);
}

/**
 * Set the password from an emailed link. The link proves the email, so it's confirmed too, and
 * every existing session is signed out. Returns the email to sign in with, or null for a bad or
 * expired link.
 */
export async function resetPassword(token: string, password: unknown): Promise<string | null> {
  await connectDb();
  const next = parse(passwordSchema, password);
  const userId = await consumeToken(token, "password");
  if (!userId) return null;
  const user = await UserModel.findByIdAndUpdate(
    userId,
    {
      $set: { passwordHash: await hashPassword(next) },
      $inc: { sessionVersion: 1 },
      $addToSet: { signInMethods: "password" },
    },
    { returnDocument: "after" },
  ).lean<UserDoc>();
  if (!user) return null;
  if (user.emailVerifiedAt === null) {
    await UserModel.updateOne({ _id: userId }, { $set: { emailVerifiedAt: new Date() } });
  }
  // A reset is the way out of too many wrong passwords (TooManySignInAttempts says so).
  await SignInFailureModel.deleteOne({ email: user.email });
  return user.email;
}

/** Change the password from the Settings page. Signs out the person's other sessions. */
export async function changePassword(userId: string, current: unknown, next: unknown) {
  await connectDb();
  const password = parse(passwordSchema, next);
  const user = await UserModel.findById(userId).lean<UserDoc>();
  if (!user?.passwordHash) throw new AccountError("This account has no password yet");
  // Counted with Sign In's wrong passwords (SIGN_IN_LIMIT), so a signed-in browser left open
  // can't be used to guess the password either.
  if (!(await checkPassword(user.email, current))) {
    throw new AccountError("Your current password is wrong.");
  }
  await UserModel.updateOne(
    { _id: user._id },
    { $set: { passwordHash: await hashPassword(password) }, $inc: { sessionVersion: 1 } },
  );
}

/**
 * Add a password to an account that has none (someone who signed up with Google), from the
 * Settings page. Their email must be confirmed.
 */
export async function setPassword(userId: string, next: unknown) {
  await connectDb();
  const password = parse(passwordSchema, next);
  const user = await UserModel.findById(userId).lean<UserDoc>();
  if (!user) throw new AccountError("Account not found");
  if (user.passwordHash) throw new AccountError("This account already has a password");
  if (!isEmailVerified(user)) throw new AccountError("Confirm your email first");
  await UserModel.updateOne(
    { _id: user._id, passwordHash: null }, // also matches a missing field
    {
      $set: { passwordHash: await hashPassword(password) },
      $inc: { sessionVersion: 1 },
      $addToSet: { signInMethods: "password" },
    },
  );
}

/** Rename from the Settings page. */
export async function updateName(userId: string, name: unknown) {
  await connectDb();
  await UserModel.updateOne({ _id: userId }, { $set: { name: parse(nameSchema, name) } });
}

/** Wrong passwords allowed for one email in a window, before sign-in pauses until it ends. */
export const SIGN_IN_LIMIT = { failures: 10, windowMs: 15 * 60 * 1000 };

/** Too many wrong passwords for this email lately: no password is checked until the window ends. */
export class TooManySignInAttempts extends AccountError {
  constructor() {
    super(
      "Too many wrong passwords for this email. Wait 15 minutes and try again, or reset your password.",
    );
  }
}

// A real hash to compare against when no account matches, so a wrong email takes as long as a
// wrong password.
let dummyHash: Promise<string> | null = null;

/**
 * The user whose email and password these are, or null. After SIGN_IN_LIMIT wrong passwords for
 * an email (counted whether or not it has an account, so this doesn't reveal which do), throws
 * TooManySignInAttempts until the window ends, so passwords can't be guessed at speed. A right
 * password clears the count.
 */
export async function checkPassword(email: unknown, password: unknown): Promise<UserDoc | null> {
  const parsedEmail = emailSchema.safeParse(email);
  if (!parsedEmail.success || typeof password !== "string" || password.length > 128) return null;
  await connectDb();
  const now = new Date();
  const failures = await SignInFailureModel.findOne({
    email: parsedEmail.data,
    expiresAt: { $gt: now },
  }).lean();
  if (failures && failures.count >= SIGN_IN_LIMIT.failures) throw new TooManySignInAttempts();

  const user = await UserModel.findOne({ email: parsedEmail.data }).lean<UserDoc>();
  const ok = user?.passwordHash
    ? await verifyPassword(password, user.passwordHash)
    : // No password to check: take as long as a real check anyway.
      (await verifyPassword(password, await (dummyHash ??= hashPassword("not a real password"))),
      false);
  if (ok) {
    await SignInFailureModel.deleteOne({ email: parsedEmail.data });
    return user;
  }
  await recordSignInFailure(parsedEmail.data, now);
  return null;
}

async function recordSignInFailure(email: string, now: Date) {
  const expiresAt = new Date(now.getTime() + SIGN_IN_LIMIT.windowMs);
  // A window that has ended starts over; otherwise this counts toward the current one.
  const restarted = await SignInFailureModel.updateOne(
    { email, expiresAt: { $lte: now } },
    { $set: { count: 1, expiresAt } },
  );
  if (restarted.matchedCount > 0) return;
  try {
    await SignInFailureModel.updateOne(
      { email },
      { $inc: { count: 1 }, $setOnInsert: { expiresAt } },
      { upsert: true },
    );
  } catch (err) {
    // Two failures at once both tried to create it: count this one on the one that won.
    if ((err as { code?: number }).code !== 11000) throw err;
    await SignInFailureModel.updateOne({ email }, { $inc: { count: 1 } });
  }
}

/** What a session token carries about the user, to notice sign-outs and confirmations. */
export type SessionState = { uid: string; sv: number; verified: boolean };

const stateOf = (user: UserDoc): SessionState => ({
  uid: user._id.toString(),
  sv: user.sessionVersion ?? 0,
  verified: isEmailVerified(user),
});

export type SignInMethod = "google" | "password" | "dev";

/**
 * Record a sign-in and return the session state. `email` must already be verified for Google
 * (the caller checks Google's flag). A verified sign-in for an account whose email isn't
 * confirmed takes it over: the password set by whoever signed up is removed and their sessions
 * end. The name and photo are set when the account is created; after that only the person
 * changes the name.
 */
export async function recordSignIn(
  email: string,
  method: SignInMethod,
  profile: { name?: string | null; image?: string | null } = {},
): Promise<SessionState> {
  await connectDb();
  const address = email.toLowerCase();

  if (method !== "password") {
    const taken = await UserModel.findOneAndUpdate(
      // Explicit null only: a missing field is an account that's already confirmed.
      { email: address, emailVerifiedAt: { $type: "null" } },
      {
        // The account is theirs now: drop what whoever signed up chose.
        $set: {
          emailVerifiedAt: new Date(),
          name: profile.name ?? null,
          image: profile.image ?? null,
        },
        $unset: { passwordHash: 1 },
        $inc: { sessionVersion: 1 },
        $pull: { signInMethods: "password" },
      },
    ).lean<UserDoc>();
    if (taken) await EmailTokenModel.deleteMany({ userId: taken._id });
  }
  const user = await UserModel.findOneAndUpdate(
    { email: address },
    {
      $setOnInsert: { email: address, name: profile.name ?? null, image: profile.image ?? null },
      $addToSet: { signInMethods: method },
    },
    { upsert: true, returnDocument: "after" },
  ).lean<UserDoc>();
  // A password account has a name already; an account from elsewhere may not.
  if (!user!.name && profile.name) {
    await UserModel.updateOne({ _id: user!._id }, { $set: { name: profile.name } });
  }
  return stateOf(user!);
}

/** The session state now, or null if the user is gone. */
export async function currentSessionState(userId: string): Promise<SessionState | null> {
  if (!Types.ObjectId.isValid(userId)) return null;
  await connectDb();
  const user = await UserModel.findById(userId)
    .select({ sessionVersion: 1, emailVerifiedAt: 1 })
    .lean<UserDoc>();
  return user ? stateOf(user) : null;
}
