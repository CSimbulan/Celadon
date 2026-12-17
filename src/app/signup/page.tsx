import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthCard, AuthLink, AuthLinks } from "@/client/components/AuthCard";
import { SignUpForm } from "@/client/components/AuthForms";
import { GoogleButton } from "@/client/components/GoogleButton";
import { HOME_PATH } from "@/lib/return-path";
import { googleEnabled } from "@/server/auth/config";
import { signedInUserId } from "@/server/auth/session";

export const metadata: Metadata = { title: "Create Account" };

export default async function SignUpPage() {
  if (await signedInUserId()) redirect(HOME_PATH);
  return (
    <AuthCard
      title="Create Account"
      subtitle={
        googleEnabled
          ? "Sign up with Google or your email."
          : "Sign up with your email. We'll send a link to confirm it."
      }
    >
      <GoogleButton />
      <SignUpForm />
      <p className="text-muted text-center text-xs">
        By creating an account, you agree to the{" "}
        <Link href="/terms" className="underline hover:decoration-2">
          Terms of Use
        </Link>{" "}
        and{" "}
        <Link href="/privacy" className="underline hover:decoration-2">
          Privacy Policy
        </Link>
        .
      </p>
      <AuthLinks>
        <AuthLink href="/signin">Sign In Instead</AuthLink>
      </AuthLinks>
    </AuthCard>
  );
}
