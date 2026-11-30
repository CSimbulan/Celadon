// Auth.js's error log, with one change: a session cookie made with a different AUTH_SECRET (from an
// earlier dev:memory run, which makes up its own secret) gets one short line per server start
// instead of a stack trace on every request. Auth.js already ignores such a cookie, so the person
// is simply signed out until they sign in again. Framework-free, so tests can call it.

let warnedAboutOldCookie = false;

export function logAuthError(error: Error) {
  if ((error as { type?: string }).type === "JWTSessionError") {
    if (!warnedAboutOldCookie) {
      warnedAboutOldCookie = true;
      console.warn(
        "[auth] Ignoring a sign-in cookie this server can't read (made with a different " +
          "AUTH_SECRET, e.g. by dev:memory). Sign in again to replace it.",
      );
    }
    return;
  }
  console.error(`[auth][error] ${error.name}: ${error.message}`);
  if (error.cause) console.error("[auth][cause]:", error.cause);
}

/** Forget that the warning was shown (tests). */
export function resetAuthLog() {
  warnedAboutOldCookie = false;
}
