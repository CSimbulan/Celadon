"use client";

import { nextTier, TIER_INFO, tierOf } from "@/lib/medals";
import { formatNumber } from "./MedalDialog";

/** A small badge for the tier reached, or "None" below bronze. */
export function TierBadge({ targets, progress }: { targets: readonly number[]; progress: number }) {
  const tier = tierOf(targets, progress);
  if (!tier) return <span className="text-muted text-xs">None</span>;
  const info = TIER_INFO[tier];
  return (
    <span
      className="rounded px-1.5 py-px text-[11px] font-semibold uppercase"
      style={{ background: info.background, color: info.text }}
    >
      {info.label}
    </span>
  );
}

/** What the bar to the next tier says: "1,234 of 10,000 to Platinum", or "Platinum reached". */
export function nextTierText(targets: readonly number[], progress: number) {
  const next = nextTier(targets, progress);
  return next
    ? `${formatNumber(progress)} of ${formatNumber(next.target)} to ${TIER_INFO[next.tier].label}`
    : `${TIER_INFO.PLATINUM.label} reached`;
}

/**
 * A bar to the next tier (full once platinum is reached), labelled with `nextTierText`. Thin in
 * the table's cells, taller (`large`) in the progress dialog.
 */
export function NextTierBar({
  targets,
  progress,
  large,
}: {
  targets: readonly number[];
  progress: number;
  large?: boolean;
}) {
  const next = nextTier(targets, progress);
  const fraction = next ? next.fraction : 1;
  const label = nextTierText(targets, progress);
  return (
    <span
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(fraction * 100)}
      title={label}
      className={
        "bg-border/60 block w-full overflow-hidden rounded-full " + (large ? "h-2.5" : "h-1.5")
      }
    >
      <span
        className="bg-brand-text block h-full rounded-full"
        style={{ width: `${Math.max(fraction * 100, 2)}%` }}
      />
    </span>
  );
}
