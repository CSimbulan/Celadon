// Runs work outside the page render it's called from, in development only.
//
// While a page renders in development, React takes a stack trace of every promise made on the way
// (for its error messages and dev tools). One GraphQL query makes thousands, so a query that takes
// a tenth of a second took several. React knows which render it's in from Node's async context, so
// the way out is a context from before there was any render: the one kept at server start
// (src/instrumentation.ts). Production React doesn't do this, so there the work just runs.

import { AsyncLocalStorage } from "node:async_hooks";

type Run = <T>(work: () => T) => T;
const kept = globalThis as { __celadonOutsideRender?: Run };

/** Call once as the server starts, before it answers anything. */
export function keepStartContext() {
  if (process.env.NODE_ENV === "development") {
    kept.__celadonOutsideRender = AsyncLocalStorage.snapshot();
  }
}

export const outsideRender: Run = (work) => (kept.__celadonOutsideRender ?? ((run) => run()))(work);
