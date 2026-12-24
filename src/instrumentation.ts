// Runs once when a Next.js server starts: says loudly in the server log when production settings
// are missing, instead of failing later on a sign-up or an email. /api/health reports the same.
// In development it also keeps the context that page data is loaded in (server/outside-render.ts).
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { keepStartContext } = await import("./server/outside-render");
  keepStartContext();
  const { missingProductionEnv } = await import("./server/env");
  const missing = missingProductionEnv();
  if (missing.length > 0) {
    console.error(
      `[celadon] Missing production settings: ${missing.join(", ")}. ` +
        "Set them in the host's environment variables.",
    );
  }
}
