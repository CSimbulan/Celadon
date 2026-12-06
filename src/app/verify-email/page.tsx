import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/client/components/AuthCard";
import { Alert, button } from "@/client/components/ui";
import { HOME_PATH } from "@/lib/return-path";
import { verifyEmail } from "@/server/auth/accounts";
import { auth } from "@/server/auth/config";

export const metadata: Metadata = { title: "Confirm Email" };

/**
 * Opened from the confirmation email. Works signed in or out: a signed-in session picks up the
 * confirmation on its next request (unconfirmed sessions re-check every time).
 */
export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  const userId = token ? await verifyEmail(token) : null;
  // A used link opened again by someone already confirmed (and signed in) isn't a problem.
  const alreadyConfirmed = !userId && (await auth())?.user?.verified === true;
  return (
    <AuthCard title={userId || alreadyConfirmed ? "Email Confirmed" : "Link Expired"}>
      {userId ? (
        <Alert tone="success">Thanks, your email is confirmed.</Alert>
      ) : alreadyConfirmed ? (
        <Alert tone="success">Your email is already confirmed.</Alert>
      ) : (
        <Alert tone="error">
          This link has expired or was already used. Sign in and use Resend in the banner to get a
          new one.
        </Alert>
      )}
      <Link href={HOME_PATH} className={button.brand}>
        Go to Celadon
      </Link>
    </AuthCard>
  );
}
