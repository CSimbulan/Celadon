"use client";

import { Plus, StickyNote, X } from "lucide-react";
import { gameImage, STATUS_ICONS } from "@/lib/game-images";
import { locationCardLabel, locationCardUrl } from "@/lib/location-cards";
import { TRADE_FLAGS } from "@/lib/owned-pokemon";
import type { OutboxEntry } from "./OutboxDialog";
import { baseName, ownedName } from "./OwnedPokemon";
import { PokemonAvatar } from "./PokemonBadges";
import { MaxSymbol } from "./PokemonTile";

/**
 * An Outbox Pokémon's card: as wide as a battle slot (116px) but only as tall as the picture and
 * the name (80px), so every card on the page is the same size.
 */
export const OUTBOX_TILE_SIZE = "h-[5rem] w-[7.25rem]";
const PICTURE = 56;

function StatusIcon({ icon, label }: { icon: "shiny" | "purified"; label: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- Cloudinary sizes it (src/lib/game-images.ts)
    <img
      src={gameImage(STATUS_ICONS[icon], { width: 16 })}
      alt={label}
      title={label}
      width={16}
      height={16}
      className="size-4 object-contain"
    />
  );
}

/**
 * One Outbox Pokémon: the picture (on its background scene, if it has one) and the name, with
 * shiny/purified icons top-left. Its full name with every tag is in the tooltip and Edit.
 * Clicking it opens Edit; X in the top-right corner removes it (the page offers Undo); the
 * quantity is in the bottom-right corner. `showLevel` (the Bulk page's Show level) puts its level,
 * when it has one, in the picture's bottom-left corner.
 */
export function OutboxTile({
  entry,
  accountName,
  onEdit,
  onRemove,
  showLevel = false,
}: {
  entry: OutboxEntry;
  accountName: string;
  onEdit: () => void;
  onRemove: () => void;
  showLevel?: boolean;
}) {
  const p = entry.pokemon;
  const name = ownedName(p, TRADE_FLAGS);
  const level = showLevel && p.level != null ? p.level : null;
  return (
    <li className="relative isolate">
      <button
        type="button"
        onClick={onEdit}
        aria-label={`Edit ${name}${level != null ? `, level ${level}` : ""} (${entry.quantity})`}
        title={entry.note ? `${name}: ${entry.note}` : name}
        className={`border-border bg-background/40 hover:bg-highlight flex flex-col items-center overflow-hidden rounded-lg border text-center transition-colors ${OUTBOX_TILE_SIZE}`}
      >
        {/* The picture is 5px below the top of the li: the card's 1px border and the band's pt-1. */}
        <MaxSymbol pokemon={p} picture={PICTURE} pictureTop={5} decorative />
        <span
          className="relative flex shrink-0 justify-center self-stretch bg-cover bg-center bg-no-repeat pt-1"
          style={
            p.locationCard
              ? { backgroundImage: `url(${locationCardUrl(p.locationCard, 240)})` }
              : undefined
          }
          title={p.locationCard ? locationCardLabel(p.locationCard) : undefined}
        >
          {/* On a background, a soft white glow keeps the Pokémon clear of the scene. */}
          <span
            className={`relative z-[2] flex ${
              p.locationCard
                ? "[&_img]:[filter:drop-shadow(0_0_3px_rgb(255_255_255/0.9))_drop-shadow(0_0_6px_rgb(255_255_255/0.6))]"
                : ""
            }`}
          >
            {p.pokemon ? (
              <PokemonAvatar pokemon={p.pokemon} size={PICTURE} shiny={p.shiny} />
            ) : (
              <span
                aria-hidden
                className="bg-highlight rounded-full"
                style={{ width: PICTURE, height: PICTURE }}
              />
            )}
          </span>
          {(p.shiny || p.purified) && (
            <span className="absolute top-0.5 left-0.5 z-[3] flex flex-col gap-0.5">
              {p.shiny && <StatusIcon icon="shiny" label="Shiny" />}
              {p.purified && <StatusIcon icon="purified" label="Purified" />}
            </span>
          )}
          {level != null && (
            <span
              aria-hidden
              className="border-border bg-surface/90 absolute bottom-0 left-0.5 z-[3] rounded-full border px-1 text-[10px] leading-3.5 font-semibold tabular-nums"
            >
              Lv {level}
            </span>
          )}
        </span>
        {/* Clear of the note icon and the count in the bottom corners. */}
        <span className="relative z-[2] max-w-full truncate px-6 text-xs leading-4 font-medium">
          {baseName(p)}
        </span>
      </button>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove ${name} from ${accountName}`}
        title="Remove"
        className="border-border bg-surface/90 text-muted hover:text-danger-text absolute top-0.5 right-0.5 z-[3] grid size-5 place-items-center rounded-full border"
      >
        <X size={12} aria-hidden />
      </button>
      {entry.note && (
        <StickyNote
          size={12}
          aria-hidden
          className="text-muted pointer-events-none absolute bottom-1 left-1 z-[3]"
        />
      )}
      <span
        aria-hidden
        className="bg-gold text-on-gold pointer-events-none absolute right-0.5 bottom-0.5 z-[3] grid h-4 min-w-4 place-items-center rounded-full px-1 text-[10px] font-semibold tabular-nums"
      >
        ×{entry.quantity}
      </span>
    </li>
  );
}

/** The dashed card after an account's Pokémon that adds one to it. */
export function OutboxAddTile({ accountName, onAdd }: { accountName: string; onAdd: () => void }) {
  return (
    <li>
      <button
        type="button"
        onClick={onAdd}
        aria-label={`Add Pokémon to ${accountName}`}
        title="Add Pokémon"
        className={`border-border text-muted hover:bg-highlight hover:text-foreground grid place-items-center rounded-lg border-2 border-dashed transition-colors ${OUTBOX_TILE_SIZE}`}
      >
        <Plus size={22} aria-hidden />
      </button>
    </li>
  );
}
