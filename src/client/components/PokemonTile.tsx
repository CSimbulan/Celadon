// The fixed-size Pokémon card of a battle party's slot (/battle/fire): the picture on top (on its
// background scene, if it has one), then its lines. The shared sizes are used by the Outbox too.

import type { ReactNode } from "react";
import { ivPercent, ivRank, levelRank, percentRank, type Rank } from "@/lib/battle-rank";
import { gameImage, MAX_ICONS, STATUS_ICONS } from "@/lib/game-images";
import { locationCardLabel, locationCardUrl } from "@/lib/location-cards";
import { MOVE_TYPES } from "@/lib/move-types";
import { baseName, moveLabel, type OwnedPokemonView } from "./OwnedPokemon";
import { workedOutCp } from "./OwnedPokemonDetails";
import { PokemonAvatar, SizePill, TypeBadge } from "./PokemonBadges";

/**
 * Every Pokémon card, filled or empty, is this size on every screen: 116px wide and 180px tall
 * (the picture, then six lines).
 */
export const SLOT_SIZE = "h-[11.25rem] w-[7.25rem]";
/** The Pokémon picture's size in a card. */
const PICTURE = 64;
/**
 * An account's Pokémon cards: three across with 4px gaps (two on phones narrower than 418px,
 * where three wouldn't fit inside a group's box: 370px plus the box's 16px and the page's 32px).
 */
export const SLOT_GRID =
  "grid grid-cols-[repeat(2,max-content)] gap-1 min-[26.125rem]:grid-cols-[repeat(3,max-content)]";
/**
 * SLOT_GRID with fixed columns, for cards with fewer than three Pokémon (the Outbox), so every
 * account card is the same width however many it holds.
 */
export const SLOT_GRID_FIXED =
  "grid grid-cols-[repeat(2,7.25rem)] gap-1 min-[26.125rem]:grid-cols-[repeat(3,7.25rem)]";
/**
 * An account card's width with three Pokémon cards across: 3 × 116px, two 4px gaps, 6px padding
 * and a 1px border each side (370px). GroupedAccountList counts columns with it. A group of four
 * is 1520px wide, so it fits in one row from a 1823px-wide window with the side nav open.
 */
export const ACCOUNT_CARD_REM = 23.125;

const RANK_TEXT: Record<Rank, string> = {
  gold: "rank-text text-rank-gold",
  purple: "rank-text text-rank-purple",
  blue: "rank-text text-rank-blue",
  orange: "rank-text text-rank-orange",
  plain: "",
};

const RANK_BORDER: Record<Rank, string> = {
  gold: "border-rank-gold",
  purple: "border-rank-purple",
  blue: "border-rank-blue",
  orange: "border-rank-orange",
  // A thin theme-colored line on the outer edge; the 3px border stays (transparent) so every slot
  // is the same size.
  plain: "border-transparent outline-1 -outline-offset-1 outline-border",
};

/** The classes of a filled card's outer element (a button): its size and level-rank border. */
export const tileClass = (pokemon: OwnedPokemonView) =>
  `bg-background/40 hover:bg-highlight relative isolate flex flex-col items-center rounded-lg border-[3px] px-0.5 py-1 text-center text-xs leading-4 transition-colors ${SLOT_SIZE} ${
    RANK_BORDER[levelRank(pokemon.level)]
  }`;

/** A dashed empty card ("Empty" in a party, "Add" on the Outbox). */
export const emptyTileClass = `border-border text-muted hover:bg-highlight grid place-items-center rounded-lg border-[3px] border-dashed text-xs transition-colors ${SLOT_SIZE}`;

/** Colored IVs already have room around them (rank-text's padding), so their slashes need no spaces. */
const isRanked = (iv: number | null) => ivRank(iv) !== "plain";

function RankText({ rank, children }: { rank: Rank; children: ReactNode }) {
  return <span className={RANK_TEXT[rank]}>{children}</span>;
}

/** A 20px game badge (shiny, shadow or purified) for the corner of the Pokémon's card. */
function StatusBadge({ icon, label }: { icon: keyof typeof STATUS_ICONS; label: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- Cloudinary sizes it (src/lib/game-images.ts)
    <img
      src={gameImage(STATUS_ICONS[icon], { width: 20 })}
      alt={label}
      title={label}
      width={20}
      height={20}
      className="size-5 object-contain"
    />
  );
}

/** The Max symbols trimmed of their empty edges are 509×390 (Gigantamax) and 507×388 (Dynamax). */
const MAX_SYMBOL_RATIO = 509 / 390;

/**
 * The game's Dynamax or Gigantamax symbol behind a Max Pokémon, sized and placed as on the game's
 * Pokémon screen, calibrated on Lapras. In the game the symbol is about 0.72 of Lapras's width and
 * 0.53 of its height, its left edge 0.66 of the way across Lapras and its top 0.16 of Lapras's
 * height above Lapras's. Lapras's icon here is wider than the game's model (64×51 in a 64px
 * picture), so the size matches by area: for a `picture`-px picture centred horizontally,
 * `pictureTop` px down its containing block, the symbol is 31/64 of the picture tall, starts 10/64
 * of it right of the centre and 1.5/64 of it above the picture's top. Solid; on a background scene
 * (`locationCard`) it gets a 1px white outline so it stands out, and none otherwise. It's on layer 1: above the picture band's background, below the
 * picture and the lines (layer 2) and the badges and type icons (layer 3); the card needs `isolate`
 * so these layers stay inside it. `decorative` leaves it out of the accessible name and tooltip,
 * for a card whose label already says Dynamax or Gigantamax.
 */
export function MaxSymbol({
  pokemon,
  picture,
  pictureTop,
  decorative = false,
}: {
  pokemon: { dynamax: boolean; gigantamax: boolean; locationCard?: string | null };
  picture: number;
  pictureTop: number;
  decorative?: boolean;
}) {
  if (!pokemon.dynamax && !pokemon.gigantamax) return null;
  const label = pokemon.gigantamax ? "Gigantamax" : "Dynamax";
  const height = Math.round((picture * 31) / 64);
  const width = Math.round(height * MAX_SYMBOL_RATIO);
  return (
    // eslint-disable-next-line @next/next/no-img-element -- Cloudinary sizes it (src/lib/game-images.ts)
    <img
      src={gameImage(MAX_ICONS[pokemon.gigantamax ? "gigantamax" : "dynamax"], {
        width,
        trim: true,
      })}
      alt={decorative ? "" : label}
      title={decorative ? undefined : label}
      width={width}
      height={height}
      className={
        "pointer-events-none absolute z-[1] " +
        (pokemon.locationCard
          ? "[filter:drop-shadow(1px_0_0_#fff)_drop-shadow(-1px_0_0_#fff)_drop-shadow(0_1px_0_#fff)_drop-shadow(0_-1px_0_#fff)]"
          : "")
      }
      style={{
        width,
        height,
        top: Math.max(0, pictureTop - Math.round((picture * 1.5) / 64)),
        left: `calc(50% + ${Math.round((picture * 10) / 64)}px)`,
      }}
    />
  );
}

function Missing() {
  return <span className="text-muted">–</span>;
}

/** A small gold count in a card's top-right corner (open notes, an Outbox quantity). */
export function CornerCount({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <span
      aria-hidden={label ? undefined : true}
      aria-label={label}
      className="bg-gold text-on-gold absolute top-0.5 right-0.5 z-[3] grid h-4 min-w-4 place-items-center rounded-full px-1 text-[10px] font-semibold"
    >
      {children}
    </span>
  );
}

/** What's inside a filled card: the corner badges, the picture band and the lines under it. */
export function PokemonTileBody({
  pokemon: member,
  corner,
}: {
  pokemon: OwnedPokemonView;
  /** Shown in the top-right corner (CornerCount). */
  corner?: ReactNode;
}) {
  const ivs = [member.ivAttack, member.ivDefense, member.ivStamina];
  // A saved CP, or one worked out from the level, IVs and base stats when none was saved.
  const cp = member.cp ?? workedOutCp(member);
  const percent = ivPercent(member.ivAttack, member.ivDefense, member.ivStamina);
  const types = member.pokemon?.types ?? [];

  return (
    <>
      {corner}
      {/* The picture is 4px below the top of the card's padding (the band's pt-1). */}
      <MaxSymbol pokemon={member} picture={PICTURE} pictureTop={4} />
      {/* Badges in the card's top-left corner, shiny first, one above the other. */}
      {(member.shiny || member.shadow || member.purified) && (
        <span className="absolute top-0.5 left-0.5 z-[3] flex flex-col gap-0.5">
          {member.shiny && <StatusBadge icon="shiny" label="Shiny" />}
          {(member.shadow || member.purified) && (
            <StatusBadge
              icon={member.shadow ? "shadow" : "purified"}
              label={member.shadow ? "Shadow" : "Purified"}
            />
          )}
        </span>
      )}
      {/* The picture's band: edge to edge across the top (negative margins undo the card's
          padding), so a background fills everything behind the picture up to the name. The
          Pokémon's types sit in its bottom-right corner, leaving the name the card's whole
          width, and its size (XXS / XXL) in the bottom-left, below the badges. */}
      <span
        className="relative -mx-0.5 -mt-1 flex shrink-0 justify-center self-stretch rounded-t-[5px] bg-cover bg-center bg-no-repeat pt-1 pb-0.5"
        style={
          member.locationCard
            ? { backgroundImage: `url(${locationCardUrl(member.locationCard, 240)})` }
            : undefined
        }
        title={member.locationCard ? locationCardLabel(member.locationCard) : undefined}
      >
        {/* On a background, a soft white glow around the Pokémon keeps it clear of the scene. */}
        <span
          className={`relative z-[2] flex shrink-0 ${
            member.locationCard
              ? "[&_img]:[filter:drop-shadow(0_0_3px_rgb(255_255_255/0.9))_drop-shadow(0_0_6px_rgb(255_255_255/0.6))]"
              : ""
          }`}
        >
          {member.pokemon ? (
            <PokemonAvatar pokemon={member.pokemon} size={PICTURE} owned={member} />
          ) : (
            <span
              aria-hidden
              className="bg-highlight rounded-full"
              style={{ width: PICTURE, height: PICTURE }}
            />
          )}
        </span>
        <SizePill pokemon={member} className="absolute bottom-0.5 left-0.5 z-[3]" />
        {types.length > 0 && (
          <span className="absolute right-0.5 bottom-0.5 z-[3] flex flex-col gap-1">
            {types.map((t) => (
              // A white ring keeps the icon clear on a background scene.
              <span key={t} className="flex rounded-full ring-1 ring-white">
                <TypeBadge type={t} size={16} />
              </span>
            ))}
          </span>
        )}
      </span>
      <span className="relative z-[2] flex w-full min-w-0 flex-col items-center">
        <span className="max-w-full truncate text-sm leading-5 font-medium">
          {baseName(member)}
        </span>
        <span className="max-w-full truncate">
          Lv{" "}
          {member.level == null ? (
            <Missing />
          ) : (
            <RankText rank={levelRank(member.level)}>{member.level}</RankText>
          )}{" "}
          · CP {cp == null ? <Missing /> : cp}
        </span>
        <span className="max-w-full truncate">
          {/* The IV percent, then the three IVs (no "·" between, to save room). */}
          {percent == null ? (
            <>
              <Missing />%
            </>
          ) : (
            <RankText rank={percentRank(percent)}>{percent}%</RankText>
          )}{" "}
          {ivs.map((iv, i) => (
            <span key={i}>
              {i > 0 && (isRanked(ivs[i - 1]) || isRanked(iv) ? "/" : " / ")}
              {iv == null ? <Missing /> : <RankText rank={ivRank(iv)}>{iv}</RankText>}
            </span>
          ))}
        </span>
        {[member.fastMove, member.chargedMove, member.chargedMove2].map((move, i) => (
          <span key={i} className="flex max-w-full min-w-0 items-center gap-1">
            {move && MOVE_TYPES[move] && <TypeBadge type={MOVE_TYPES[move]} size={14} />}
            <span className="truncate">{move ? moveLabel(move) : <Missing />}</span>
          </span>
        ))}
      </span>
    </>
  );
}
