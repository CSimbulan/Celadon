import { signInWith } from "@/app/auth-actions";
import { googleEnabled } from "@/server/auth/config";
import { GoogleIcon } from "./Logo";
import { button, Divider } from "./ui";

/**
 * "Continue with Google" (when it's configured), then an "or" divider before the email form.
 * Used by Sign In and Create Account: either one creates the account if it's new.
 */
export function GoogleButton({ next }: { next?: string | null }) {
  if (!googleEnabled) return null;
  return (
    <>
      <form action={signInWith.bind(null, "google", next ?? null)}>
        <button type="submit" className={`${button.neutral} w-full`}>
          <GoogleIcon />
          Continue with Google
        </button>
      </form>
      <Divider>or</Divider>
    </>
  );
}
