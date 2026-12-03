import { permanentRedirect } from "next/navigation";

/**
 * The Outbox's old address (it was Trade Fodder). Redirected here rather than in next.config.ts:
 * a config redirect left the address bar on /trade after signing in with `next=/trade`.
 */
export default function OldTradePage() {
  permanentRedirect("/outbox");
}
