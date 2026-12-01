"use client";

import { useState } from "react";
import type { PokemonFieldsFragment } from "@/gql/graphql";
import { gameImage, TYPE_ICONS } from "@/lib/game-images";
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

/**
 * Where a Pokémon's picture goes: its trimmed game icon from Cloudinary (shiny when `shiny` is
 * set and a shiny icon is uploaded), or the dex number if neither is uploaded or the image fails
 * to load.
 */
export function PokemonAvatar({
  pokemon,
  size = 36,
  shiny = false,
}: {
  pokemon: Pick<PokemonFieldsFragment, "dex" | "imageUrl" | "shinyImageUrl" | "name">;
  size?: number;
  /** Show the shiny icon when one is uploaded (falls back to the normal icon otherwise). */
  shiny?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const src = (shiny && pokemon.shinyImageUrl) || pokemon.imageUrl;
  if (src && !failed) {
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
        onError={() => setFailed(true)}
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
