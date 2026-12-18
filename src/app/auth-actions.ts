"use server";

import { AuthError } from "next-auth";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  AccountError,
  TooManySignInAttempts,
  changePassword,
  checkEmail,
  checkSignUp,
  requestPasswordEmail,
  resendVerification,
  resetPassword,
  setPassword,
  signUp,
  updateName,
} from "@/server/auth/accounts";
import { HOME_PATH, safeReturnPath } from "@/lib/return-path";
import { deleteUser } from "@/server/delete-user";
import { configuredSiteUrl } from "@/server/env";
import { clientIp, FORM_LIMITS, hitLimit, TOO_MANY_FROM_NETWORK } from "@/server/rate-limit";
import { HONEYPOT_FIELD, honeypotFilled } from "@/lib/honeypot";
import { auth, signIn, signOut, TOO_MANY_ATTEMPTS } from "@/server/auth/config";
import { field, kept, type FormState } from "./form-data";

// Server actions for the sign-in, sign-up, password and Settings pages. Each returns a FormState
// for useActionState; success usually ends in a redirect (thrown by signIn) instead.

/**
 * The site's address for emailed links: AUTH_URL or the Vercel deployment's own address (see
 * configuredSiteUrl), else, locally, this request's origin.
 */
async function baseUrl(): Promise<string> {
  const configured = configuredSiteUrl();
  if (configured) return configured;
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

/**
 * Whether this visitor has used a form that creates accounts or sends email too often lately
 * (see FORM_LIMITS). Only applies where the host says who the visitor is.
 */
async function overFormLimit(form: keyof typeof FORM_LIMITS): Promise<boolean> {
  const ip = clientIp(await headers());
  if (!ip) return false;
  const { max, windowMs } = FORM_LIMITS[form];
  return hitLimit(`${form}:${ip}`, max, windowMs);
}

const EMAIL_FAILED = "We couldn't send the email just now. Try again in a few minutes.";

/** Sign in with email and password; on success this redirects (signIn throws the redirect). */
async function passwordSignIn(email: string, password: string, redirectTo = HOME_PATH) {
  await signIn("password", { email, password, redirectTo });
}

/**
 * Turn an AccountError into a message for the form, keeping what was typed in `values`;
 * anything else is a real failure.
 */
function failure(err: unknown, values?: Record<string, string>): FormState {
  if (err instanceof AccountError) return { error: err.message, values };
  if (err instanceof AuthError && (err as { code?: string }).code === TOO_MANY_ATTEMPTS) {
    return { error: new TooManySignInAttempts().message, values };
  }
  if (err instanceof AuthError) return { error: "Wrong email or password.", values };
  throw err;
}

export async function signInWithPassword(_prev: FormState, formData: FormData): Promise<FormState> {
  try {
    await passwordSignIn(
      field(formData, "email"),
      field(formData, "password"),
      safeReturnPath(field(formData, "next")) ?? HOME_PATH,
    );
  } catch (err) {
    return failure(err, kept(formData, ["email"]));
  }
  return null;
}

/**
 * Signs in with Google or the dev login, then goes to `next` (a page opened while signed out)
 * or the dashboard. A failure comes back to Sign In with the error's type.
 */
export async function signInWith(
  provider: "google" | "dev",
  next: string | null,
  formData?: FormData,
) {
  const path = safeReturnPath(next);
  const options = provider === "dev" ? { email: formData?.get("email") } : {};
  try {
    await signIn(provider, { ...options, redirectTo: path ?? HOME_PATH });
  } catch (err) {
    // signIn signals success by throwing a redirect; only handle real auth failures here.
    if (err instanceof AuthError) {
      redirect(`/signin?error=${err.type}${path ? `&next=${encodeURIComponent(path)}` : ""}`);
    }
    throw err;
  }
}

export async function signUpAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = field(formData, "email");
  const password = field(formData, "password");
  const input = { name: field(formData, "name"), email, password };
  // Only a sign-up that could go through counts toward the limit, not one with a typo.
  try {
    checkSignUp(input);
  } catch (err) {
    return failure(err, kept(formData, ["name", "email"]));
  }
  if (await overFormLimit("signUp")) {
    return { error: TOO_MANY_FROM_NETWORK, values: kept(formData, ["name", "email"]) };
  }
  const honeypot = honeypotFilled(formData.get(HONEYPOT_FIELD));
  if (honeypot) console.warn("[bot-check] Create Account's honeypot was filled in");
  try {
    const result = await signUp(input, await baseUrl(), { honeypot });
    if (result.status === "check-inbox") {
      const values = kept(formData, ["name", "email"]);
      return result.email === "failed"
        ? { values, error: EMAIL_FAILED }
        : {
            values,
            message:
              "That email already signs in with Google. We sent it a link to add a password; " +
              "open it to finish.",
          };
    }
  } catch (err) {
    return failure(err, kept(formData, ["name", "email"]));
  }
  // Signed in straight away; the banner asks them to confirm their email.
  try {
    await passwordSignIn(email, password);
  } catch (err) {
    return failure(err);
  }
  return null;
}

export async function forgotPasswordAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    checkEmail(field(formData, "email"));
  } catch (err) {
    return failure(err, kept(formData, ["email"]));
  }
  if (await overFormLimit("passwordEmail")) {
    return { error: TOO_MANY_FROM_NETWORK, values: kept(formData, ["email"]) };
  }
  try {
    await requestPasswordEmail(field(formData, "email"), await baseUrl());
  } catch (err) {
    return failure(err, kept(formData, ["email"]));
  }
  return {
    message: "If an account uses that email, we sent it a link to reset the password.",
  };
}

export async function resetPasswordAction(
  token: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const password = field(formData, "password");
  let email: string | null;
  try {
    email = await resetPassword(token, password);
  } catch (err) {
    return failure(err);
  }
  if (!email) return { error: "This link has expired or was already used. Ask for a new one." };
  try {
    await passwordSignIn(email, password);
  } catch (err) {
    return failure(err);
  }
  return null;
}

export async function resendVerificationAction(): Promise<FormState> {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in first." };
  const outcome = await resendVerification(session.user.id, await baseUrl());
  if (outcome === "sent") return { message: "Sent. Check your inbox." };
  if (outcome === "throttled") return { error: "We just sent one. Wait a minute, then try again." };
  if (outcome === "failed") return { error: EMAIL_FAILED };
  return { message: "Your email is already confirmed." };
}

/**
 * Set or change the password from the Settings page. Other sessions are signed out; this one
 * signs in again with the new password so it carries on.
 */
export async function savePasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const session = await auth();
  if (!session?.user?.id || !session.user.email) return { error: "Sign in first." };
  const next = field(formData, "password");
  try {
    if (formData.has("current")) {
      await changePassword(session.user.id, field(formData, "current"), next);
    } else {
      await setPassword(session.user.id, next);
    }
  } catch (err) {
    return failure(err);
  }
  try {
    await passwordSignIn(session.user.email, next, "/settings?saved=password");
  } catch (err) {
    return failure(err);
  }
  return null;
}

export async function updateNameAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const session = await auth();
  if (!session?.user?.id) return { error: "Sign in first." };
  try {
    await updateName(session.user.id, field(formData, "name"));
  } catch (err) {
    return failure(err, kept(formData, ["name"]));
  }
  revalidatePath("/", "layout");
  return { message: "Saved.", values: kept(formData, ["name"]) };
}

/**
 * Delete Account on the Settings page: the person types their email to confirm, then their
 * Celadon account and everything in it is deleted and they're signed out.
 */
export async function deleteUserAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const session = await auth();
  if (!session?.user?.id || !session.user.email) return { error: "Sign in first." };
  const typed = field(formData, "confirm").trim().toLowerCase();
  if (typed !== session.user.email.toLowerCase()) {
    return { error: "Type your email exactly as shown to confirm." };
  }
  await deleteUser(session.user.id);
  await signOut({ redirectTo: "/?deleted=1" });
  return null;
}

export async function signOutAction() {
  await signOut({ redirectTo: "/signin" });
}
