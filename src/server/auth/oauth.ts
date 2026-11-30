// Whether a Google sign-in's email is verified by Google. Emails join accounts together, so an
// unverified one would let someone sign in to another person's account.

export function oauthEmailVerified(
  provider: string,
  { email, profile }: { email: string | null | undefined; profile?: Record<string, unknown> },
): boolean {
  if (!email) return false;
  if (provider === "google") return profile?.email_verified === true;
  // Other providers (the Credentials ones) are checked elsewhere.
  return true;
}
