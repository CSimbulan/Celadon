"use client";

import {
  Combobox,
  ComboboxInput,
  ComboboxOption,
  ComboboxOptions,
  Description,
  Field,
  Label,
} from "@headlessui/react";
import { Search, Tag, Users, X } from "lucide-react";
import { useRef, type ReactNode } from "react";
import { chipKey, sameChip, suggest, type SearchChip } from "@/lib/search-chips";
import { iconButton } from "./ui";

const KIND_LABELS = {
  account: "Account",
  group: "Group",
  team: "Team",
  tag: "Tag",
  item: "Item",
  text: "Text",
} as const;

const defaultIcon = (chip: SearchChip) =>
  chip.kind === "tag" ? (
    <Tag size={13} aria-hidden className="text-muted shrink-0" />
  ) : chip.kind === "group" ? (
    <Users size={13} aria-hidden className="text-muted shrink-0" />
  ) : chip.kind === "text" ? (
    <Search size={13} aria-hidden className="text-muted shrink-0" />
  ) : null;

/**
 * One search box for several things at once: typing suggests accounts, groups, teams, tags or items
 * (and the
 * text itself, which can combine parts with , & and brackets), and each pick becomes a chip.
 * Backspace in an empty box removes the last chip. What's typed but not yet picked still searches
 * (see `matchesChips`).
 */
export function ChipSearch({
  label,
  placeholder,
  options,
  chips,
  onChipsChange,
  query,
  onQueryChange,
  iconOf,
  example = "(ash, misty) & lucky",
}: {
  label: string;
  placeholder: string;
  /** Every account, group, team and tag that can be picked. */
  options: SearchChip[];
  chips: SearchChip[];
  onChipsChange: (chips: SearchChip[]) => void;
  query: string;
  onQueryChange: (query: string) => void;
  /** An icon for a chip, such as a team's emblem; groups, tags and text have their own. */
  iconOf?: (chip: SearchChip) => ReactNode;
  /** A combined search for the hint under the box, in terms the page's chips understand. */
  example?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const suggestions = suggest(query, options, chips);
  const icon = (chip: SearchChip) => iconOf?.(chip) ?? defaultIcon(chip);
  const remove = (chip: SearchChip) => {
    onChipsChange(chips.filter((c) => !sameChip(c, chip)));
    input.current?.focus();
  };

  return (
    <Field className="flex max-w-2xl flex-col gap-1">
      <Label className="text-sm font-medium">{label}</Label>
      <Combobox
        multiple
        value={chips}
        by={sameChip}
        onChange={(next: SearchChip[]) => {
          onChipsChange(next);
          onQueryChange("");
        }}
      >
        <div className="relative">
          {/* Looks like one text field; a click anywhere in it (but a chip's X) types in it. */}
          <div
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) {
                e.preventDefault();
                input.current?.focus();
              }
            }}
            className="border-border bg-field focus-within:border-brand-text focus-within:ring-brand/30 flex cursor-text flex-wrap items-center gap-1.5 rounded-lg border py-1.5 pr-9 pl-3 focus-within:ring-2"
          >
            <Search size={16} aria-hidden className="text-muted pointer-events-none shrink-0" />
            {chips.map((chip) => (
              <span
                key={chipKey(chip)}
                className="bg-highlight inline-flex max-w-full items-center gap-1 rounded-full py-0.5 pr-0.5 pl-2 text-sm"
              >
                {icon(chip)}
                <span className="truncate">
                  {chip.kind === "text" ? `“${chip.label}”` : chip.label}
                </span>
                <button
                  type="button"
                  aria-label={`Remove ${chip.label}`}
                  title="Remove"
                  onClick={() => remove(chip)}
                  className="hover:bg-foreground/20 grid size-5 shrink-0 cursor-pointer place-items-center rounded-full transition-colors"
                >
                  <X size={12} aria-hidden />
                </button>
              </span>
            ))}
            <ComboboxInput
              ref={input}
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Backspace" && query === "" && chips.length > 0)
                  onChipsChange(chips.slice(0, -1));
              }}
              placeholder={chips.length ? "" : placeholder}
              autoComplete="off"
              className="min-w-24 flex-1 bg-transparent py-0.5 text-base outline-none sm:text-sm"
            />
          </div>
          {(chips.length > 0 || query) && (
            <button
              type="button"
              aria-label="Clear Search"
              title="Clear Search"
              onClick={() => {
                onChipsChange([]);
                onQueryChange("");
                input.current?.focus();
              }}
              className={`${iconButton.plain} absolute top-1/2 right-1.5 size-7 -translate-y-1/2`}
            >
              <X size={14} aria-hidden />
            </button>
          )}
          {/* Not modal: picking several keeps the list open, and the page (Clear Search, the
              results) must stay reachable meanwhile, by screen readers too. */}
          <ComboboxOptions
            modal={false}
            aria-label="Suggestions"
            className="border-border bg-field absolute inset-x-0 top-full z-30 mt-1 max-h-72 overflow-y-auto rounded-xl border p-1 shadow-lg empty:hidden"
          >
            {suggestions.map((chip) => (
              <ComboboxOption
                key={chipKey(chip)}
                value={chip}
                className="data-focus:bg-highlight flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm"
              >
                {icon(chip)}
                {chip.kind === "text" ? (
                  <span className="min-w-0 flex-1 truncate">Search for “{chip.label}”</span>
                ) : (
                  <>
                    <span className="min-w-0 flex-1 truncate">
                      {chip.label}
                      {chip.detail && <span className="text-muted"> ({chip.detail})</span>}
                    </span>
                    <span className="text-muted text-xs">
                      {" "}
                      {chip.kindLabel ?? KIND_LABELS[chip.kind]}
                    </span>
                  </>
                )}
              </ComboboxOption>
            ))}
          </ComboboxOptions>
        </div>
      </Combobox>
      <Description className="text-muted text-xs">
        Use , for or, &amp; for and, and brackets to group: {example}
      </Description>
    </Field>
  );
}
