"use client";

import { useEffect, useMemo, useState } from "react";

/** localStorage key for one page's Show bulk accounts toggle. */
export const showBulkKey = (page: string) => `celadon.showBulk.${page}`;

/**
 * A page's accounts without the bulk ones, unless this page's Show bulk accounts toggle is on
 * (remembered per device, off by default). `toggle` is null while the owner has no bulk
 * accounts, so the switch only shows when it would change something.
 */
export function useBulkFilter<T extends { bulk?: boolean | null }>(
  page: string,
  accounts: readonly T[],
) {
  const key = showBulkKey(page);
  const [show, setShow] = useState(false);
  useEffect(() => {
    try {
      // Read after mounting, so the server render and the first browser render match.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setShow(localStorage.getItem(key) === "1");
    } catch {
      // Private window or blocked storage: keep them hidden.
    }
  }, [key]);
  const save = (next: boolean) => {
    setShow(next);
    try {
      if (next) localStorage.setItem(key, "1");
      else localStorage.removeItem(key);
    } catch {
      // Not saved; it still applies until the page is reloaded.
    }
  };
  const count = useMemo(() => accounts.filter((a) => a.bulk).length, [accounts]);
  const shown = useMemo<T[]>(
    () => (show ? [...accounts] : accounts.filter((a) => !a.bulk)),
    [accounts, show],
  );
  const toggle = count > 0 ? <BulkToggle show={show} count={count} onChange={save} /> : null;
  return {
    /** The accounts this page shows. */
    shown,
    /** The switch, for beside the page's Sort By. */
    toggle,
    /** For the page's "add an account first" box: the switch, when there are bulk accounts. */
    emptyHint: toggle ? (
      <div className="border-border mt-1 flex flex-col items-center gap-2 border-t pt-3">
        {!show && <p className="text-muted text-sm">Your bulk accounts are hidden on this page.</p>}
        {toggle}
      </div>
    ) : null,
  };
}

/** The Show bulk accounts switch. */
export function BulkToggle({
  show,
  count,
  onChange,
}: {
  show: boolean;
  count: number;
  onChange: (show: boolean) => void;
}) {
  return (
    <label className="flex items-center gap-2 text-sm whitespace-nowrap">
      <input
        type="checkbox"
        role="switch"
        checked={show}
        onChange={(e) => onChange(e.target.checked)}
        className="size-4"
      />
      Show bulk accounts
      <span className="text-muted">({count})</span>
    </label>
  );
}

/** The small "Bulk" tag beside a bulk account's name. */
export function BulkChip() {
  return (
    <span className="border-border text-muted rounded-full border px-1.5 text-[0.7rem] leading-4 font-medium">
      Bulk
    </span>
  );
}
