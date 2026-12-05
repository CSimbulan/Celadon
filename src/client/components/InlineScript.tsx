"use client";

/**
 * An inline <script> for the root layout's <head> that runs before the first paint (the theme and
 * side nav scripts).
 *
 * The server sends it as a normal script, which the browser runs while parsing the page. In the
 * browser React only hydrates it, but if React ever has to create it there instead (for example
 * when it re-renders the page after a hydration error), a script element it makes never runs and
 * React logs "Encountered a script tag while rendering React component". So in the browser it's
 * rendered as `text/plain`, an inert data block React doesn't warn about; the attribute differs
 * from the server's on purpose, hence suppressHydrationWarning.
 */
export function InlineScript({ code }: { code: string }) {
  return (
    <script
      type={typeof window === "undefined" ? undefined : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: code }}
    />
  );
}
