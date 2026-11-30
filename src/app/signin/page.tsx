import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { signInWith } from "@/app/auth-actions";
import { AuthCard, AuthLink, AuthLinks } from "@/client/components/AuthCard";
import { PasswordSignInForm } from "@/client/components/AuthForms";
import { GoogleButton } from "@/client/components/GoogleButton";
import { TextField } from "@/client/components/TextField";
import { Alert, button, Divider } from "@/client/components/ui";
import { HOME_PATH, safeReturnPath } from "@/lib/return-path";
import { devLoginEnabled } from "@/server/auth/config";
import { signedInUserId } from "@/server/auth/session";

export const metadata: Metadata = { title: "Sign In" };

const ERRORS: Record<string, string> = {
  CredentialsSignin: "Wrong email or password.",
  UnverifiedEmail:
    "That Google account's email isn't verified yet. Verify it with Google, then try again.",
  AccessDenied: "Sign-in was cancelled or isn't allowed.",
};

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  const { error, next: nextParam } = await searchParams;
  // The page they opened while signed out, to go back to afterwards.
  const next = safeReturnPath(nextParam);
  if (await signedInUserId()) redirect(next ?? HOME_PATH);

  return (
    <AuthCard title="Sign In" subtitle="Welcome back to Celadon.">
      {error && <Alert tone="error">{ERRORS[error] ?? "Sign-in failed. Try again."}</Alert>}

      <GoogleButton next={next} />

      <PasswordSignInForm next={next} />
      <AuthLinks>
        <AuthLink href="/forgot-password">Forgot Password?</AuthLink>
        <AuthLink href="/signup">Create Account</AuthLink>
      </AuthLinks>

      {devLoginEnabled && (
        <>
          <Divider>development</Divider>
          <form action={signInWith.bind(null, "dev", next)} className="flex flex-col gap-3">
            <TextField
              name="email"
              type="email"
              label="Dev Email"
              required
              help="Development only: signs in with just an email."
            />
            <button type="submit" className={button.neutral}>
              Sign In (Dev)
            </button>
          </form>
        </>
      )}
    </AuthCard>
  );
}
