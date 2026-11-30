import mongoose, { Schema, type Model, type Types } from "mongoose";

// Explicit interfaces: Mongoose's InferSchemaType is slow enough to exhaust tsc's memory.
type Timestamps = { createdAt: Date; updatedAt: Date };
const { ObjectId } = Schema.Types;

export interface UserDoc extends Timestamps {
  _id: Types.ObjectId;
  email: string;
  name: string | null;
  /** Their Google photo from when the account was created (null: initials). */
  image: string | null;
  /** scrypt hash for email-and-password sign-in (see auth/passwords.ts); missing if none set. */
  passwordHash?: string | null;
  /**
   * When the email was confirmed. Null for an email-and-password sign-up that hasn't confirmed
   * yet. Missing for accounts that came through Google or the dev login, which count as
   * confirmed (see isEmailVerified).
   */
  emailVerifiedAt?: Date | null;
  /** Bumped to sign out existing sessions (password changes, a verified takeover). */
  sessionVersion?: number;
  /** How they've signed in: "google", "password" (and "dev" in development). */
  signInMethods?: string[];
}

/** Whether a user's email is confirmed: only an explicit null means it isn't. */
export const isEmailVerified = (u: Pick<UserDoc, "emailVerifiedAt">) => u.emailVerifiedAt !== null;

export const EMAIL_TOKEN_KINDS = ["verify", "password"] as const;
export type EmailTokenKind = (typeof EMAIL_TOKEN_KINDS)[number];

/** A link emailed to confirm an address or set a password. Only the token's hash is stored. */
export interface EmailTokenDoc extends Timestamps {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  kind: EmailTokenKind;
  tokenHash: string;
  expiresAt: Date;
}

/**
 * Wrong passwords for one email within a window; enough of them pause password sign-in for that
 * email until the window ends (see checkPassword). Removed once expired.
 */
export interface SignInFailureDoc {
  _id: Types.ObjectId;
  email: string;
  count: number;
  expiresAt: Date;
}

/** How many times one key (e.g. "signUp:<ip>") was used in its window (see hitLimit). */
export interface RateLimitDoc {
  _id: Types.ObjectId;
  key: string;
  count: number;
  expiresAt: Date;
}

const userSchema = new Schema<UserDoc>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, default: null },
    image: { type: String, default: null },
    passwordHash: { type: String },
    emailVerifiedAt: { type: Date },
    sessionVersion: { type: Number },
    signInMethods: { type: [String], default: undefined },
  },
  { timestamps: true },
);

const emailTokenSchema = new Schema<EmailTokenDoc>(
  {
    userId: { type: ObjectId, ref: "User", required: true },
    kind: { type: String, enum: EMAIL_TOKEN_KINDS, required: true },
    tokenHash: { type: String, required: true, unique: true },
    // MongoDB removes them once expired (the TTL monitor runs about once a minute).
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
  },
  { timestamps: true },
);

const signInFailureSchema = new Schema<SignInFailureDoc>({
  email: { type: String, required: true, unique: true },
  count: { type: Number, required: true, default: 0 },
  // The TTL monitor removes it about a minute after this; checkPassword also ignores it after.
  expiresAt: { type: Date, required: true, index: { expires: 0 } },
});

const rateLimitSchema = new Schema<RateLimitDoc>({
  key: { type: String, required: true, unique: true },
  count: { type: Number, required: true, default: 0 },
  // Removed by the TTL monitor about a minute after this; hitLimit also ignores it after.
  expiresAt: { type: Date, required: true, index: { expires: 0 } },
});

function model<T>(name: string, schema: Schema<T>): Model<T> {
  // This file runs more than once in one server: Next.js dev reloads it, and the page code and the
  // API code each load their own copy. Replace an existing model rather than reuse it (a reused
  // model keeps its old schema). Overwrite instead of deleteModel(): deleteModel also drops the
  // model's collection from the connection, and a copy still held by other code then buffers
  // every query until it times out after a reconnect.
  return mongoose.model<T>(name, schema, undefined, { overwriteModels: true });
}

export const UserModel = model("User", userSchema);
export const EmailTokenModel = model("EmailToken", emailTokenSchema);
export const SignInFailureModel = model("SignInFailure", signInFailureSchema);
export const RateLimitModel = model("RateLimit", rateLimitSchema);
