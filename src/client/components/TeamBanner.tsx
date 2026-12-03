import { gameImage, TEAM_BACKGROUND_CARD_TOP, TEAM_BACKGROUNDS } from "@/lib/game-images";
import type { Team } from "@/lib/teams";

/** Strip sizes, in CSS pixels: the widest each one gets, and its height. */
const STRIPS = {
  /** An account's card on a type page (/battle/fire): up to ~615px wide. */
  card: { width: 640, height: 56, className: "h-14" },
  /** An account's section on Trade Fodder: up to the page's 1,120px. */
  section: { width: 1120, height: 40, className: "h-10" },
} as const;

/**
 * Text and outline colour that reads on each team's background: white on Mystic's blue and
 * Valor's red, black on Instinct's yellow and the no-team background.
 */
export const BANNER_INK: Record<Team, "white" | "black"> = {
  MYSTIC: "white",
  VALOR: "white",
  INSTINCT: "black",
  NONE: "black",
};

/**
 * A strip of the team's background across the top of an account's card or section (decorative).
 * Cloudinary crops it to the strip from the middle of the image (a little higher on cards, for
 * some teams: TEAM_BACKGROUND_CARD_TOP); narrower screens crop the sides further. With `cover`, it fills its positioned parent instead (a header row drawn on top of it).
 */
export function TeamBanner({
  team,
  size,
  cover = false,
  className = "",
}: {
  team: Team;
  size: keyof typeof STRIPS;
  cover?: boolean;
  className?: string;
}) {
  const strip = STRIPS[size];
  const layout = cover ? "absolute inset-0 h-full w-full" : `block w-full ${strip.className}`;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- Cloudinary sizes it (src/lib/game-images.ts)
    <img
      src={gameImage(TEAM_BACKGROUNDS[team], {
        width: strip.width,
        height: strip.height,
        keepTop: size === "card" ? TEAM_BACKGROUND_CARD_TOP[team] : undefined,
      })}
      alt=""
      aria-hidden
      loading="lazy"
      className={`${layout} object-cover ${className}`}
    />
  );
}
