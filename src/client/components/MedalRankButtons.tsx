"use client";

// The buttons that pick a medal's rank (None and the four tiers) or Legacy 50's level, each with
// its picture: in one account's progress dialog, and in the dialog that checks off many accounts.

import type { MedalFieldsFragment } from "@/gql/graphql";
import { legacyColors, MEDAL_TIERS, TIER_INFO, type MedalTier } from "@/lib/medals";
import { LegacyMedal, MedalPicture } from "./MedalBadges";
import { formatNumber } from "./MedalDialog";
import { CeladonGradient } from "./ui";

const compact = new Intl.NumberFormat("en", { notation: "compact" });

const SELECTED = "ring-foreground ring-offset-surface ring-2 ring-offset-2";

/** One rank, in its tier's color, with the count it starts at. */
export function RankButton({
  medal,
  rank,
  selected,
  pictures,
  onPick,
}: {
  medal: MedalFieldsFragment;
  rank: MedalTier | "NONE";
  selected: boolean;
  /** Show the medal's picture at this rank (Show Rank As: Image). */
  pictures: boolean;
  onPick: () => void;
}) {
  const info = rank === "NONE" ? null : TIER_INFO[rank];
  const label = info?.label ?? "None";
  const target = rank === "NONE" ? 0 : medal.targets[MEDAL_TIERS.indexOf(rank)]!;
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={`${label} (${formatNumber(target)})`}
      title={`${label}: ${formatNumber(target)}`}
      onClick={onPick}
      style={info ? { background: info.background, color: info.text } : undefined}
      className={
        "relative flex min-w-0 flex-col items-center overflow-hidden rounded-lg px-1 pt-2 pb-3 text-xs font-semibold transition-shadow sm:text-sm " +
        (info ? "" : "border-border bg-surface text-foreground border ") +
        (selected ? SELECTED : "hover:opacity-90")
      }
    >
      {pictures && (
        <span aria-hidden className="mb-1 empty:hidden">
          <MedalPicture
            medalKey={medal.id}
            tier={rank === "NONE" ? null : rank}
            size={36}
            noFallback
          />
        </span>
      )}
      <span className="max-w-full truncate">{label}</span>
      <span className="text-[11px] font-normal tabular-nums">{compact.format(target)}</span>
      {info && <CeladonGradient className="absolute inset-x-0 bottom-0 h-1" />}
    </button>
  );
}

/** One Legacy 50 level (41 to 50), or Don't Have (null, two columns wide). */
export function LevelButton({
  level,
  selected,
  pictures,
  onPick,
}: {
  level: number | null;
  selected: boolean;
  pictures: boolean;
  onPick: () => void;
}) {
  const label = level ? String(level) : "Don't Have";
  const colors = level ? legacyColors(level) : null;
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={level ? `Level ${level}` : label}
      onClick={onPick}
      style={colors && !pictures ? { background: colors.dark, color: "#ffffff" } : undefined}
      className={
        "flex min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-1 py-2 text-xs font-semibold tabular-nums transition-shadow sm:text-sm " +
        (colors && !pictures ? "" : "border-border bg-surface text-foreground border ") +
        (level ? "" : "col-span-2 ") +
        (selected ? SELECTED : "hover:opacity-90")
      }
    >
      {pictures && (
        <span aria-hidden>
          <LegacyMedal level={level} size={36} />
        </span>
      )}
      <span className="max-w-full truncate">{label}</span>
    </button>
  );
}
