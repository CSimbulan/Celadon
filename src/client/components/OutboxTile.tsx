"use client";

import {
  type Announcements,
  closestCenter,
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  arrayMove,
  rectSortingStrategy,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Plus, StickyNote, X } from "lucide-react";
import { gameImage, STATUS_ICONS } from "@/lib/game-images";
import { locationCardLabel, locationCardUrl } from "@/lib/location-cards";
import { FLAG_LABELS, TRADE_FLAGS } from "@/lib/owned-pokemon";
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
/** The small pills on the picture: the size and the level. */
const PILL =
  "border-border bg-surface/90 rounded-full border px-1 text-[10px] leading-3.5 font-semibold";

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
  dragOff,
}: {
  entry: OutboxEntry;
  accountName: string;
  onEdit: () => void;
  onRemove: () => void;
  showLevel?: boolean;
  /** Dragging is off (the search hides some of the account's Pokémon). */
  dragOff: boolean;
}) {
  const p = entry.pokemon;
  const name = ownedName(p, TRADE_FLAGS);
  const level = showLevel && p.level != null ? p.level : null;
  const size = p.xxs ? "xxs" : p.xxl ? "xxl" : null;
  // Dragged by the picture button. No touch-none: on a phone a swipe over the tiles still scrolls
  // (dragging waits for a press and hold), and a long press doesn't select or open the image menu.
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: entry.id, disabled: dragOff });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={"relative isolate " + (isDragging ? "z-10 rounded-lg shadow-lg" : "")}
    >
      <button
        type="button"
        ref={setActivatorNodeRef}
        // Not while dragging is off: they'd mark the button disabled for screen readers.
        {...(dragOff ? {} : { ...attributes, ...listeners })}
        onClick={onEdit}
        aria-label={`Edit ${name}${level != null ? `, level ${level}` : ""} (${entry.quantity})`}
        title={entry.note ? `${name}: ${entry.note}` : name}
        className={`border-border hover:bg-highlight flex flex-col items-center overflow-hidden rounded-lg border text-center transition-colors select-none [-webkit-touch-callout:none] ${isDragging ? "bg-surface" : "bg-background/40"} ${dragOff ? "" : "cursor-grab active:cursor-grabbing"} ${OUTBOX_TILE_SIZE}`}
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
              <PokemonAvatar pokemon={p.pokemon} size={PICTURE} owned={p} />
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
          {(size || level != null) && (
            // The size (XXS / XXL) above the level (Bulk only), in the picture's bottom-left.
            <span
              aria-hidden
              className="absolute bottom-0 left-0.5 z-[3] flex flex-col items-start gap-0.5"
            >
              {size && <span className={PILL}>{FLAG_LABELS[size]}</span>}
              {level != null && <span className={`${PILL} tabular-nums`}>Lv {level}</span>}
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
        className="border-border bg-surface/90 text-muted hover:bg-surface hover:border-current hover:text-danger-text absolute top-0.5 right-0.5 z-[3] grid size-5 cursor-pointer place-items-center rounded-full border transition-colors"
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

// Sensor options at module level, so they aren't new objects on every render.
const MOUSE = { activationConstraint: { distance: 4 } };
// On touch, dragging starts after a short press so swipes still scroll the page.
const TOUCH = { activationConstraint: { delay: 200, tolerance: 6 } };
// Space picks a Pokémon up (Enter still opens Edit); arrows move it, Space or Enter drops it.
const KEYBOARD = {
  coordinateGetter: sortableKeyboardCoordinates,
  keyboardCodes: { start: ["Space"], cancel: ["Escape"], end: ["Space", "Enter"] },
};
const SCREEN_READER_HELP = {
  draggable:
    "To reorder, press Space to pick up the Pokémon, use the arrow keys to move it, then Space " +
    "again to drop it, or Escape to cancel. Enter edits it.",
};

/**
 * One account's Outbox Pokémon, in the order given, then the dashed add card. Dragging a Pokémon
 * (unless `dragOff`) calls `onReorder` with every id in the new order; it moves only inside this
 * account.
 */
export function OutboxPokemonList({
  entries,
  accountName,
  className,
  dragOff,
  showLevel,
  onReorder,
  onEdit,
  onRemove,
  onAdd,
}: {
  entries: OutboxEntry[];
  accountName: string;
  className: string;
  dragOff: boolean;
  showLevel: boolean;
  onReorder: (ids: string[]) => void;
  onEdit: (entry: OutboxEntry) => void;
  onRemove: (entry: OutboxEntry) => void;
  onAdd: () => void;
}) {
  const sensors = useSensors(
    useSensor(MouseSensor, MOUSE),
    useSensor(TouchSensor, TOUCH),
    useSensor(KeyboardSensor, KEYBOARD),
  );
  const ids = entries.map((e) => e.id);
  const nameOf = (id: string | number) => {
    const entry = entries.find((e) => e.id === id);
    return entry ? ownedName(entry.pokemon, TRADE_FLAGS) : "the Pokémon";
  };
  const placeOf = (id: string | number) => `place ${ids.indexOf(String(id)) + 1} of ${ids.length}`;
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${nameOf(active.id)}.`,
    onDragOver: ({ active, over }) =>
      over ? `${nameOf(active.id)} moved to ${placeOf(over.id)}.` : undefined,
    onDragEnd: ({ active, over }) =>
      over
        ? `Dropped ${nameOf(active.id)} at ${placeOf(over.id)}.`
        : `Dropped ${nameOf(active.id)}.`,
    onDragCancel: ({ active }) => `Moving ${nameOf(active.id)} was cancelled.`,
  };

  function onDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const from = ids.indexOf(String(active.id));
    const to = ids.indexOf(String(over.id));
    if (from === -1 || to === -1) return;
    onReorder(arrayMove(ids, from, to));
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={onDragEnd}
      accessibility={{ announcements, screenReaderInstructions: SCREEN_READER_HELP }}
    >
      <SortableContext items={ids} strategy={rectSortingStrategy} disabled={dragOff}>
        <ol className={className} aria-label={`${accountName}'s Outbox`}>
          {entries.map((entry) => (
            <OutboxTile
              key={entry.id}
              entry={entry}
              accountName={accountName}
              onEdit={() => onEdit(entry)}
              onRemove={() => onRemove(entry)}
              showLevel={showLevel}
              dragOff={dragOff}
            />
          ))}
          <OutboxAddTile accountName={accountName} onAdd={onAdd} />
        </ol>
      </SortableContext>
    </DndContext>
  );
}
