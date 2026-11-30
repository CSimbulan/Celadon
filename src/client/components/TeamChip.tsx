import { TEAM_INFO, type Team } from "@/lib/teams";

/** A small pill in the team's color. */
export function TeamChip({ team }: { team: Team }) {
  const info = TEAM_INFO[team];
  return (
    <span
      className="inline-block rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap"
      style={{ background: info.background, color: info.text }}
    >
      {info.label}
    </span>
  );
}
