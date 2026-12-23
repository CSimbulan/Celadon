"use client";

import { useState } from "react";
import type { PokemonFieldsFragment } from "@/gql/graphql";
import { partyTypeLabel, type PartyType } from "@/lib/battle";
import { gameImage, TYPE_ICONS } from "@/lib/game-images";
import { FLAG_LABELS, sizeOf } from "@/lib/owned-pokemon";
import { TYPE_INFO, type PokemonType } from "@/lib/pokemon-types";

/**
 * A type's round icon from the game, with its name beside it when `label` is set. Without the
 * label the name is the icon's alternative text (and tooltip), so screen readers still hear it.
 */
export function TypeBadge({
  type,
  label = false,
  size = 20,
}: {
  type: PokemonType;
  label?: boolean;
  size?: number;
}) {
  const name = TYPE_INFO[type].label;
  const icon = (
    // eslint-disable-next-line @next/next/no-img-element -- Cloudinary sizes it (src/lib/game-images.ts)
    <img
      src={gameImage(TYPE_ICONS[type], { width: size })}
      alt={label ? "" : name}
      title={label ? undefined : name}
      width={size}
      height={size}
      loading="lazy"
      className="inline-block shrink-0"
    />
  );
  if (!label) return icon;
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap">
      {icon}
      {name}
    </span>
  );
}

/** A Poké Ball drawn to sit where a type icon would, for Generic parties (any type). */
function PokeBall({ size, title }: { size: number; title?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      width={size}
      height={size}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      className="inline-block shrink-0"
    >
      {title && <title>{title}</title>}
      <circle cx="16" cy="16" r="14.5" fill="#ffffff" stroke="#1f2937" strokeWidth="2" />
      <path d="M1.5 16a14.5 14.5 0 0 1 29 0Z" fill="#e3350d" stroke="#1f2937" strokeWidth="2" />
      <circle cx="16" cy="16" r="4.5" fill="#ffffff" stroke="#1f2937" strokeWidth="2.5" />
    </svg>
  );
}

/**
 * A battle party's badge: its type's icon, or a Poké Ball for a Generic party. With `label`, the
 * name ("Fire", "Generic") shows beside it; without, it's the alternative text and tooltip.
 */
export function PartyTypeBadge({
  type,
  label = false,
  size = 20,
}: {
  type: PartyType;
  label?: boolean;
  size?: number;
}) {
  if (type !== "GENERIC") return <TypeBadge type={type} label={label} size={size} />;
  if (!label) return <PokeBall size={size} title={partyTypeLabel(type)} />;
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap">
      <PokeBall size={size} />
      {partyTypeLabel(type)}
    </span>
  );
}

/**
 * Where a Pokémon's picture goes: its trimmed game icon from Cloudinary (shiny when `shiny` is
 * set and a shiny icon is uploaded), or the dex number if neither is uploaded or the image fails
 * to load.
 */
export function PokemonAvatar({
  pokemon,
  size = 36,
  owned,
}: {
  pokemon: Pick<PokemonFieldsFragment, "dex" | "imageUrl" | "shinyImageUrl" | "name"> &
    Partial<
      Pick<
        PokemonFieldsFragment,
        | "megaImageUrl"
        | "megaShinyImageUrl"
        | "gigantamaxImageUrl"
        | "gigantamaxShinyImageUrl"
        | "femaleImageUrl"
        | "femaleShinyImageUrl"
      >
    >;
  size?: number;
  /**
   * The owned Pokémon's tags that change its picture: Shiny, Mega, Gigantamax and Female, each
   * shown when that picture is uploaded (else the next one along, down to the plain picture).
   */
  owned?: { shiny?: boolean; mega?: boolean; gigantamax?: boolean; female?: boolean };
}) {
  const shiny = !!owned?.shiny;
  // Mega or Gigantamax first, then female, then the plain picture.
  const look =
    owned?.mega && pokemon.megaImageUrl
      ? { normal: pokemon.megaImageUrl, shiny: pokemon.megaShinyImageUrl }
      : owned?.gigantamax && pokemon.gigantamaxImageUrl
        ? { normal: pokemon.gigantamaxImageUrl, shiny: pokemon.gigantamaxShinyImageUrl }
        : owned?.female && pokemon.femaleImageUrl
          ? { normal: pokemon.femaleImageUrl, shiny: pokemon.femaleShinyImageUrl }
          : null;
  // The icons tried in turn: that look's shiny (if asked for) and normal one, then the plain
  // Pokémon's shiny and normal one.
  const tries = [
    ...new Set(
      [
        shiny ? look?.shiny : null,
        look?.normal,
        shiny ? pokemon.shinyImageUrl : null,
        pokemon.imageUrl,
      ].filter((url): url is string => !!url),
    ),
  ];
  const [failed, setFailed] = useState<readonly string[]>([]);
  const src = tries.find((url) => !failed.includes(url));
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- Cloudinary sizes it (src/lib/game-images.ts)
      <img
        src={src}
        alt=""
        width={size}
        height={size}
        loading="lazy"
        className="shrink-0 object-contain"
        // Fixed in CSS too: the base styles' `height: auto` would let a tall image grow past `size`.
        style={{ width: size, height: size }}
        onError={() => setFailed((list) => [...list, src])}
      />
    );
  }
  return (
    <span
      aria-hidden
      className="bg-brand-tint/40 text-brand-text grid shrink-0 place-items-center rounded-full text-[10px] font-semibold tabular-nums dark:bg-white/10"
      style={{ width: size, height: size }}
    >
      #{pokemon.dex}
    </span>
  );
}

/** A small pill on a Pokémon's picture: its size, or its level on the Outbox's Bulk page. */
export const picturePill =
  "border-border bg-surface/90 rounded-full border px-1 text-[10px] leading-3.5 font-semibold";

/**
 * A Pokémon's size, XXS or XXL, as a small pill for a corner of its picture (nothing when it's
 * neither). Hidden from screen readers: the name or label beside it says the size.
 */
export function SizePill({
  pokemon,
  className = "",
}: {
  pokemon: Parameters<typeof sizeOf>[0];
  className?: string;
}) {
  const size = sizeOf(pokemon);
  if (!size) return null;
  return (
    <span aria-hidden className={`${picturePill} ${className}`}>
      {FLAG_LABELS[size]}
    </span>
  );
}

/** Legendary, Mythical, Ultra Beast and Costume tags, when they apply. */
export function PokemonTags({ pokemon }: { pokemon: PokemonFieldsFragment }) {
  const tags = [
    pokemon.legendary && "Legendary",
    pokemon.mythical && "Mythical",
    pokemon.ultraBeast && "Ultra Beast",
    pokemon.costume && "Costume",
  ].filter(Boolean) as string[];
  return (
    <>
      {tags.map((tag) => (
        <span key={tag} className="text-muted border-border rounded border px-1 text-[11px]">
          {tag}
        </span>
      ))}
    </>
  );
}
