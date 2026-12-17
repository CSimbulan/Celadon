"use client";

import { useQuery } from "@apollo/client/react";
import { Listbox, ListboxButton, ListboxOption, ListboxOptions } from "@headlessui/react";
import { Check, ChevronDown, Tag } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import type { NoteTagFieldsFragment } from "@/gql/graphql";
import { NoteTagsQuery } from "../operations";

export type NoteTag = NoteTagFieldsFragment;

/** The owner's note tags, oldest first (empty while loading). */
export function useNoteTags(): NoteTag[] {
  const { data } = useQuery(NoteTagsQuery);
  return data?.me.noteTags ?? [];
}

/** A tag's colored chip. */
export function TagChip({
  tag,
  className = "",
}: {
  tag: Pick<NoteTag, "name" | "color" | "textColor">;
  className?: string;
}) {
  return (
    <span
      style={{ background: tag.color, color: tag.textColor }}
      className={`inline-flex max-w-full items-center truncate rounded-full px-2 py-0.5 text-xs font-medium ${className}`}
    >
      {tag.name}
    </span>
  );
}

/**
 * Pick any number of the owner's tags. The button shows the chosen chips (or "Add tags"); the
 * list ticks each one. `onChange` gets the ids in the owner's tag order. `id` goes on the
 * button, so a <label htmlFor> can name it; `compact` is the small version on a note.
 */
export function TagPicker(props: {
  id?: string;
  value: readonly string[];
  onChange: (ids: string[]) => void;
  compact?: boolean;
  label?: string;
}) {
  const tags = useNoteTags();
  return (
    <TagListbox
      {...props}
      tags={tags}
      footer={
        <Link href="/tags" className="text-brand-text text-xs underline hover:decoration-2">
          Edit Tags
        </Link>
      }
    />
  );
}

type ChipTag = { id: string; name: string; color: string; textColor: string };

/**
 * TagPicker's list for any set of tags (Wishlist column tags use it too). `footer` goes under
 * the list, such as a link to where the tags are edited.
 */
export function TagListbox({
  id,
  tags,
  value,
  onChange,
  compact = false,
  label = "Tags",
  footer,
  emptyText = "No tags yet.",
}: {
  id?: string;
  tags: readonly ChipTag[];
  value: readonly string[];
  onChange: (ids: string[]) => void;
  compact?: boolean;
  label?: string;
  footer?: ReactNode;
  emptyText?: string;
}) {
  const chosen = new Set(value);
  const shown = tags.filter((t) => chosen.has(t.id));
  return (
    <Listbox
      value={[...value]}
      onChange={(ids: string[]) => {
        const next = new Set(ids);
        onChange(tags.filter((t) => next.has(t.id)).map((t) => t.id));
      }}
      multiple
    >
      <ListboxButton
        id={id}
        aria-label={id ? undefined : label}
        className={
          compact
            ? "hover:bg-highlight flex min-h-6 max-w-full flex-wrap items-center gap-1 rounded-full px-0.5 text-left"
            : "border-border bg-field focus:border-brand-text focus:ring-brand/30 flex min-h-9 min-w-40 flex-wrap items-center gap-1 rounded-lg border px-2 py-1 text-left text-sm outline-none focus:ring-2"
        }
      >
        {shown.length > 0 ? (
          shown.map((t) => <TagChip key={t.id} tag={t} />)
        ) : (
          <span className="text-muted inline-flex items-center gap-1 text-xs">
            <Tag size={12} aria-hidden />
            Add tags
          </span>
        )}
        {!compact && <ChevronDown size={16} aria-hidden className="ml-auto shrink-0 opacity-70" />}
      </ListboxButton>
      <ListboxOptions
        anchor="bottom start"
        className="border-border bg-field z-50 mt-1 max-h-72 w-56 overflow-y-auto rounded-xl border p-1 text-sm shadow-lg outline-none"
      >
        {tags.length === 0 && <p className="text-muted px-2 py-1.5 text-sm">{emptyText}</p>}
        {tags.map((t) => (
          <ListboxOption
            key={t.id}
            value={t.id}
            className="group data-focus:bg-highlight flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5"
          >
            <Check
              size={14}
              aria-hidden
              className="text-brand-text invisible shrink-0 group-data-selected:visible"
            />
            <TagChip tag={t} />
          </ListboxOption>
        ))}
        {footer && <div className="border-border mt-1 border-t px-2 pt-1.5 pb-1">{footer}</div>}
      </ListboxOptions>
    </Listbox>
  );
}
