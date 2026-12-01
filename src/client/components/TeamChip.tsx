import { gameImage, TEAM_EMBLEMS } from "@/lib/game-images";
import { TEAM_INFO, type Team } from "@/lib/teams";

/** A thin outline around an image's shape, from four 1px drop shadows. */
const OUTLINE = (color: string) =>
  ["1px 0", "-1px 0", "0 1px", "0 -1px"].map((at) => `drop-shadow(${at} 0 ${color})`).join(" ");

/**
 * The team's emblem from the game. Decorative by default (the team is named nearby); pass
 * `labelled` where the emblem is the only sign of the team, so screen readers hear it. `outline`
 * draws a thin white or black stroke round it, for when it sits on its own team's colour.
 */
export function TeamEmblem({
  team,
  size = 16,
  labelled = false,
  outline,
}: {
  team: Team;
  size?: number;
  labelled?: boolean;
  outline?: "white" | "black";
}) {
  const label = TEAM_INFO[team].label;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- Cloudinary sizes it (src/lib/game-images.ts)
    <img
      src={gameImage(TEAM_EMBLEMS[team], { width: size })}
      alt={labelled ? label : ""}
      title={label}
      width={size}
      height={size}
      loading="lazy"
      className="inline-block shrink-0 object-contain"
      style={outline ? { filter: OUTLINE(outline === "white" ? "#ffffff" : "#111827") } : undefined}
    />
  );
}

/** A small pill in the team's color, with its emblem. */
export function TeamChip({ team }: { team: Team }) {
  const info = TEAM_INFO[team];
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap"
      style={{ background: info.background, color: info.text }}
    >
      <TeamEmblem team={team} size={14} />
      {info.label}
    </span>
  );
}
