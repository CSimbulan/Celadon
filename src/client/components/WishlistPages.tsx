"use client";

import { useMutation } from "@apollo/client/react";
import { Menu, MenuButton, MenuItem, MenuItems, MenuSeparator } from "@headlessui/react";
import { Check, ChevronDown, Pencil, Plus } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import type { SearchChip } from "@/lib/search-chips";
import {
  WISHLIST_PAGE_LIMIT,
  WISHLIST_PAGE_NAME_MAX,
  wishlistPageNameSchema,
} from "@/lib/wishlist";
import {
  CreateWishlistPageMutation,
  DeleteWishlistPageMutation,
  UpdateWishlistPageMutation,
} from "../operations";
import { wishlistPageHelp } from "../help/wishlist";
import {
  chipsToFilter,
  columnChip,
  columnName,
  columnsOnPage,
  FLAG_CHIPS,
  filterToChips,
  tagChip,
  type WishlistColumn,
  type WishlistPage,
  type WishlistTag,
} from "../wishlist-columns";
import { ChipSearch } from "./ChipSearch";
import { ConfirmDelete, Dialog } from "./Dialog";
import { PokemonAvatar } from "./PokemonBadges";
import { TextField } from "./TextField";
import { Alert, button } from "./ui";

/** Where a Wishlist page is (null: the main Wishlist), filtered to the side nav's pick if any. */
export const wishlistPageHref = (pageId: string | null, scopeId?: string) =>
  (pageId ? `/wishlist/pages/${pageId}` : "/wishlist") + (scopeId ? `/${scopeId}` : "");

/**
 * The Page dropdown: All Columns, then each page (each its own address), then New Page and, on a
 * page, Edit Page.
 */
export function WishlistPageMenu({
  pages,
  current,
  scopeId,
  onNew,
  onEdit,
}: {
  pages: readonly WishlistPage[];
  current: WishlistPage | null;
  scopeId?: string;
  onNew: () => void;
  onEdit: () => void;
}) {
  const item =
    "data-focus:bg-highlight flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm";
  const link = (page: WishlistPage | null) => {
    const on = (page?.id ?? null) === (current?.id ?? null);
    return (
      <MenuItem key={page?.id ?? "all"}>
        <Link
          href={wishlistPageHref(page?.id ?? null, scopeId)}
          aria-current={on ? "page" : undefined}
          className={`${item} ${on ? "text-brand-text font-semibold" : ""}`}
        >
          <span className="min-w-0 flex-1 truncate">{page?.name ?? "All Columns"}</span>
          {on && <Check size={16} aria-hidden className="shrink-0" />}
        </Link>
      </MenuItem>
    );
  };
  return (
    <div className="flex items-center gap-2 text-sm">
      <span className="font-medium" id="wishlist-page-label">
        Page
      </span>
      <Menu>
        <MenuButton
          aria-labelledby="wishlist-page-label wishlist-page-current"
          className="border-border bg-field text-foreground data-focus:border-brand-text flex max-w-60 items-center gap-1 rounded-full border px-3 py-1.5"
        >
          <span id="wishlist-page-current" className="truncate">
            {current?.name ?? "All Columns"}
          </span>
          <ChevronDown size={14} aria-hidden className="shrink-0 opacity-70" />
        </MenuButton>
        <MenuItems
          anchor="bottom start"
          className="border-border bg-surface z-20 mt-1 max-h-80 w-60 overflow-y-auto rounded-xl border p-1 shadow-lg outline-none"
        >
          {link(null)}
          {pages.map(link)}
          <MenuSeparator className="bg-border my-1 h-px" />
          <MenuItem disabled={pages.length >= WISHLIST_PAGE_LIMIT}>
            <button type="button" onClick={onNew} className={`${item} data-disabled:opacity-50`}>
              <Plus size={15} aria-hidden />
              New Page
            </button>
          </MenuItem>
          {current && (
            <MenuItem>
              <button type="button" onClick={onEdit} className={item}>
                <Pencil size={14} aria-hidden />
                Edit Page
              </button>
            </MenuItem>
          )}
        </MenuItems>
      </Menu>
    </div>
  );
}

/**
 * New Page / Edit Page: a name and a filter of columns (column tags, Pokémon tags, single
 * columns or text; any part matching picks a column, no parts picks all), with a preview of the
 * columns it picks. Editing also offers Delete Page.
 */
export function WishlistPageDialog({
  open,
  page,
  columns,
  tags,
  onClose,
  onSaved,
  onDeleted,
}: {
  open: boolean;
  /** The page to edit (null: a new one). */
  page: WishlistPage | null;
  columns: readonly WishlistColumn[];
  tags: readonly WishlistTag[];
  onClose: () => void;
  /** After a save, with the page's id. */
  onSaved: (id: string) => void;
  onDeleted: () => void;
}) {
  return (
    <PageForm
      // A fresh form each time it opens, for the page being edited.
      key={`${open}-${page?.id ?? "new"}`}
      open={open}
      page={page}
      columns={columns}
      tags={tags}
      onClose={onClose}
      onSaved={onSaved}
      onDeleted={onDeleted}
    />
  );
}

function PageForm({
  open,
  page,
  columns,
  tags,
  onClose,
  onSaved,
  onDeleted,
}: Parameters<typeof WishlistPageDialog>[0]) {
  const [name, setName] = useState(page?.name ?? "");
  const [chips, setChips] = useState<SearchChip[]>(() =>
    page ? filterToChips(page.filter, { columns, tags }) : [],
  );
  const [query, setQuery] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [create, created] = useMutation(CreateWishlistPageMutation);
  const [update, updated] = useMutation(UpdateWishlistPageMutation);
  const [remove, removed] = useMutation(DeleteWishlistPageMutation);
  const busy = created.loading || updated.loading;

  // What's typed but not picked yet counts too, as it does in the search.
  const typed = query.trim();
  const filter = chipsToFilter(
    typed ? [...chips, { kind: "text", id: typed, label: typed }] : chips,
  );
  const preview = columnsOnPage({ order: page?.order ?? [], filter }, columns, tags);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const parsed = wishlistPageNameSchema.safeParse(name);
    if (!parsed.success) {
      setProblem(parsed.error.issues[0]?.message ?? "Check the name");
      return;
    }
    setProblem(null);
    try {
      if (page) {
        await update({ variables: { id: page.id, name: parsed.data, filter } });
        onSaved(page.id);
      } else {
        const result = await create({ variables: { name: parsed.data, filter } });
        const id = result.data?.createWishlistPage.page.id;
        if (id) onSaved(id);
      }
    } catch (err) {
      setProblem((err as Error).message);
    }
  }

  return (
    <>
      <Dialog
        open={open && !confirming}
        onClose={onClose}
        title={page ? "Edit Page" : "New Page"}
        help={wishlistPageHelp}
        wide
        actions={
          <>
            {page && (
              <button
                type="button"
                className="border-danger-text text-danger-text hover:bg-highlight mr-auto inline-flex items-center rounded-lg border px-4 py-2.5 text-sm font-semibold"
                onClick={() => setConfirming(true)}
              >
                Delete Page
              </button>
            )}
            <button type="button" className={button.cancel} onClick={onClose}>
              Cancel
            </button>
            <button type="submit" form="wishlist-page-form" className={button.save} disabled={busy}>
              {page ? "Save" : "Create Page"}
            </button>
          </>
        }
      >
        <form
          id="wishlist-page-form"
          onSubmit={save}
          noValidate
          className="flex flex-col gap-4"
          aria-label="Page"
        >
          <p className="text-muted text-sm">
            A page shows the columns its filter picks, in an order of its own. A column shows when
            any part of the filter matches it; with no parts, every column shows.
          </p>
          {problem && <Alert tone="error">{problem}</Alert>}
          <TextField
            label="Name"
            value={name}
            maxLength={WISHLIST_PAGE_NAME_MAX}
            autoFocus
            onChange={(e) => {
              setName(e.target.value);
              if (problem) setProblem(null);
            }}
            placeholder="e.g. Legendaries"
          />
          <ChipSearch
            label="Show Columns With"
            placeholder="Column tag, Pokémon tag, column or text"
            options={[...tags.map(tagChip), ...FLAG_CHIPS, ...columns.map(columnChip)]}
            chips={chips}
            onChipsChange={setChips}
            query={query}
            onQueryChange={setQuery}
            example="(zacian, zamazenta) & shiny"
          />
          <div className="flex flex-col gap-2">
            <p className="text-sm font-medium" role="status">
              {filter.length === 0
                ? `Every column (${preview.length})`
                : `${preview.length} of ${columns.length} ${columns.length === 1 ? "column" : "columns"}`}
            </p>
            {preview.length > 0 && (
              <ul className="flex flex-wrap gap-1.5" aria-label="Columns on This Page">
                {preview.map((c) => (
                  <li
                    key={c.id}
                    className="border-border flex items-center gap-1 rounded-full border py-0.5 pr-2 pl-0.5 text-xs"
                  >
                    {c.pokemon.pokemon && (
                      <PokemonAvatar
                        pokemon={c.pokemon.pokemon}
                        size={20}
                        shiny={c.pokemon.shiny}
                      />
                    )}
                    {columnName(c)}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </form>
      </Dialog>
      <ConfirmDelete
        open={open && confirming}
        title={page ? `Delete ${page.name}?` : ""}
        busy={removed.loading}
        onCancel={() => setConfirming(false)}
        onDelete={() => {
          if (!page) return;
          remove({ variables: { id: page.id } })
            .then(() => onDeleted())
            .catch((err: Error) => {
              setConfirming(false);
              setProblem(err.message);
            });
        }}
      >
        The page and its column order go; its columns and every account&apos;s boxes stay.
      </ConfirmDelete>
    </>
  );
}
