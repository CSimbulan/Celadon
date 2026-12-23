"use client";

import { ArrowDown, ArrowUp } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  type AccountSort,
  DEFAULT_SORT,
  FIXED_ORDER,
  type PageSort,
  type PageSortKey,
  parsePageSort,
  parseSort,
  serializeSort,
  SORT_LABELS,
  sortForPage,
  startDir,
} from "@/lib/account-sort";
import type { GroupInfo } from "./Groups";

/** Where General's sort is kept on this device. */
export const GENERAL_SORT_KEY = "celadon.accountSort";

/** A value kept in localStorage (which can be unavailable), read after mounting. */
function useStored<S extends { key: string; dir: "asc" | "desc" }>(
  storageKey: string,
  parse: (value: unknown) => S,
  fallback: S,
): [S, (next: S) => void] {
  const [value, setValue] = useState<S>(fallback);
  useEffect(() => {
    try {
      // Read after mounting, so the server render and the first browser render match.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setValue(parse(localStorage.getItem(storageKey)));
    } catch {
      // Private window or blocked storage: keep the default.
    }
    // `parse` is a plain function of the page's settings; read once per key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey]);
  const save = (next: S) => {
    setValue(next);
    try {
      localStorage.setItem(storageKey, serializeSort(next));
    } catch {
      // Not saved; it still applies until the page is reloaded.
    }
  };
  return [value, save];
}

/** General's sort on this device. */
export const useGeneralSort = () =>
  useStored<AccountSort>(GENERAL_SORT_KEY, parseSort, DEFAULT_SORT);

type PageAccount = Parameters<typeof sortForPage>[0][number] & {
  id: string;
  groupId?: string | null;
};

export type PageSortSettings<T> = {
  /** Kept per device as `celadon.sort.<page>`. */
  page: string;
  /** The page's own drag order ("Battle Order"), if it has one. */
  ownLabel?: string;
  /** Whether the page's own order is the default (else Same as Accounts). Default: true. */
  ownByDefault?: boolean;
  /** The page's own count ("Lucky Friends") and how to work it out. */
  extraLabel: string;
  extraOf: (account: T) => number;
  groupInfo: Map<string, GroupInfo>;
};

/**
 * A page's accounts in the order picked in its Sort By control (remembered per device), and the
 * props for that control. Without a saved choice, pages with their own order use it (unless
 * `ownByDefault` is off) and the rest follow General.
 */
export function usePageSort<T extends PageAccount>(
  accounts: readonly T[],
  { page, ownLabel, ownByDefault = true, extraLabel, extraOf, groupInfo }: PageSortSettings<T>,
) {
  const hasOwn = ownLabel !== undefined;
  const fallback: PageSort = { key: hasOwn && ownByDefault ? "own" : "general", dir: "asc" };
  const [sort, setSort] = useStored<PageSort>(
    `celadon.sort.${page}`,
    (value) => parsePageSort(value, fallback, hasOwn),
    fallback,
  );
  const [general] = useGeneralSort();
  const sorted = useMemo(
    () =>
      sortForPage(accounts, sort, {
        general,
        hasOwn,
        extraOf,
        groupNameOf: (a) => (a.groupId ? (groupInfo.get(a.groupId)?.group.name ?? null) : null),
      }),
    [accounts, sort, general, hasOwn, extraOf, groupInfo],
  );
  const props: SortByProps = { sort, onChange: setSort, general, ownLabel, extraLabel };
  return { sorted, sort, sortBy: props };
}

type SortByProps = {
  /** The dropdown's label: "Sort By", or "Sort Accounts By" where the Pokémon have one too. */
  label?: string;
  sort: PageSort;
  onChange: (next: PageSort) => void;
  general: AccountSort;
  ownLabel?: string;
  extraLabel: string;
};

const describeGeneral = (general: AccountSort) =>
  general.key === "custom"
    ? "Accounts is in your own order."
    : `Accounts is sorted by ${SORT_LABELS[general.key]}, ${general.dir === "asc" ? "ascending" : "descending"}.`;

/** The Sort By dropdown, a direction button for the column sorts, and what Accounts is set to. */
export function SortBy({
  label = "Sort By",
  sort,
  onChange,
  general,
  ownLabel,
  extraLabel,
}: SortByProps) {
  const options: { key: PageSortKey; label: string }[] = [
    { key: "general", label: "Same as Accounts" },
    ...(ownLabel ? [{ key: "own" as const, label: ownLabel }] : []),
    { key: "name", label: "Name" },
    { key: "team", label: "Team" },
    { key: "group", label: "Group" },
    { key: "level", label: "Level" },
    { key: "extra", label: extraLabel },
  ];
  const fixed = FIXED_ORDER.includes(sort.key);
  const asc = sort.dir === "asc";
  const Icon = asc ? ArrowUp : ArrowDown;
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <label className="flex items-center gap-2 font-medium">
        {label}
        <select
          value={sort.key}
          onChange={(e) => {
            const key = e.target.value as PageSortKey;
            onChange({ key, dir: startDir(key) });
          }}
          className="border-border bg-field text-foreground hover:bg-highlight rounded-full border px-3 py-1.5 font-normal transition-colors"
        >
          {options.map((o) => (
            <option key={o.key} value={o.key}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
      {!fixed && (
        <button
          type="button"
          onClick={() => onChange({ ...sort, dir: asc ? "desc" : "asc" })}
          title={asc ? "Sort Descending" : "Sort Ascending"}
          className="border-border text-foreground hover:bg-highlight inline-flex items-center gap-1 rounded-full border px-3 py-1.5 font-medium"
        >
          <Icon size={14} aria-hidden />
          {asc ? "Ascending" : "Descending"}
        </button>
      )}
      {sort.key === "general" && <span className="text-muted">{describeGeneral(general)}</span>}
    </div>
  );
}
