import type { PokemonFieldsFragment } from "@/gql/graphql";
import { TYPE_INFO, type PokemonType } from "@/lib/pokemon-types";

/**
 * A small pill in the type's color. Planned: an icon per type in place of the name (keep the name
 * as the accessible label); see "Type icons" in context/sessions.md.
 */
export function TypeBadge({ type }: { type: PokemonType }) {
  const info = TYPE_INFO[type];
  return (
    <span
      className="inline-block rounded px-1.5 py-px text-[11px] font-semibold uppercase"
      style={{ background: info.background, color: info.text }}
    >
      {info.label}
    </span>
  );
}

/**
 * Where a Pokémon's picture goes. pokemon-go-api doesn't serve image URLs yet, so this shows the
 * dex number until it does.
 */
export function PokemonAvatar({
  pokemon,
  size = 36,
}: {
  pokemon: Pick<PokemonFieldsFragment, "dex" | "imageUrl" | "name">;
  size?: number;
}) {
  if (pokemon.imageUrl) {
    // eslint-disable-next-line @next/next/no-img-element -- remote sprites, sized by the caller
    return <img src={pokemon.imageUrl} alt="" width={size} height={size} className="shrink-0" />;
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
