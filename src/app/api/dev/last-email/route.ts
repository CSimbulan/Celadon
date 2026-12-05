import { devLoginEnabled } from "@/server/auth/config";
import { outbox } from "@/server/email";

/**
 * Development only (with the dev login on and no BREVO_API_KEY): the last email that would have
 * been sent to `?to=` (and, for feedback, with Reply-To `?replyTo=`), so the e2e tests can follow
 * a confirmation link or check a feedback email. 404 everywhere else.
 */
export function GET(request: Request) {
  if (!devLoginEnabled || process.env.BREVO_API_KEY) return new Response(null, { status: 404 });
  const params = new URL(request.url).searchParams;
  const to = params.get("to")?.toLowerCase();
  const replyTo = params.get("replyTo")?.toLowerCase();
  const email = outbox.findLast(
    (e) => (!to || e.to === to) && (!replyTo || e.replyTo?.toLowerCase() === replyTo),
  );
  return email ? Response.json(email) : new Response(null, { status: 404 });
}
