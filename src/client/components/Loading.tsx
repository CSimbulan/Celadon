import { LogoMark } from "./Logo";

/**
 * What a page shows while its data loads: the Celadon mark rolling in place, as if on an invisible
 * floor, with "Loading." under it gaining a dot at a time up to three, centered in the open space
 * below the top bar and beside the side nav (`.loading-area` and the animations are in
 * globals.css; the logo holds still for anyone who prefers reduced motion). Screen readers hear
 * `label` instead, e.g. "Loading your accounts".
 */
export function Loading({ label }: { label: string }) {
  return (
    <div
      role="status"
      className="loading-area flex flex-col items-center justify-center gap-6 overflow-hidden p-8"
    >
      <span className="sr-only">{label}</span>
      <div aria-hidden className="logo-roll">
        <LogoMark size={96} />
      </div>
      <p aria-hidden className="text-muted text-[1.75rem] font-medium">
        <LoadingDots />
      </p>
    </div>
  );
}

/**
 * A small "Loading." that stays where it's put, for a part of a page that loads after the rest
 * (Home's tracker sections): `Loading` fills the whole page area, so it would cover what's already
 * shown.
 */
export function InlineLoading({ label }: { label: string }) {
  return (
    <p role="status" className="text-muted text-sm">
      <span className="sr-only">{label}</span>
      <span aria-hidden>
        <LoadingDots />
      </span>
    </p>
  );
}

/** "Loading." with its dots cycling from one to three, for places too small for the logo. */
export function LoadingDots() {
  return (
    <>
      Loading.<span className="loading-dot-2">.</span>
      <span className="loading-dot-3">.</span>
    </>
  );
}
