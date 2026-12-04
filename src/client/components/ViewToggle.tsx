"use client";

import { useEffect, useState } from "react";

/**
 * A page's view (List or Cards, Battle's icon sizes…) as chosen on this device, kept in
 * localStorage under `key`. Read after mounting, so the server render and the first browser render
 * match; storage can be unavailable (private window), and then the default is kept.
 */
export function useSavedView<V extends string>(
  key: string,
  views: readonly V[],
  fallback: V,
): [V, (view: V) => void] {
  const [view, setView] = useState<V>(fallback);
  useEffect(() => {
    try {
      const saved = localStorage.getItem(key);
      if ((views as readonly (string | null)[]).includes(saved)) {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setView(saved as V);
      }
    } catch {
      // Private window or blocked storage: keep the default.
    }
    // `views` is a module-level constant on every page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const save = (next: V) => {
    setView(next);
    try {
      localStorage.setItem(key, next);
    } catch {
      // Not saved; it still applies until the page is reloaded.
    }
  };
  return [view, save];
}

/**
 * The View switch: one pill of buttons, the chosen one celadon blue. `shortLabels` (optional) are
 * shown on phones so the switch stays on one line. `labelledBy` names the group after a visible
 * label (otherwise it's "View").
 */
export function ViewToggle<V extends string>({
  views,
  labels,
  shortLabels,
  value,
  onChange,
  labelledBy,
}: {
  views: readonly V[];
  labels: Record<V, string>;
  shortLabels?: Record<V, string>;
  value: V;
  onChange: (view: V) => void;
  labelledBy?: string;
}) {
  return (
    <div
      role="group"
      aria-label={labelledBy ? undefined : "View"}
      aria-labelledby={labelledBy}
      className="border-border flex overflow-hidden rounded-full border text-sm font-medium"
    >
      {views.map((v) => (
        <button
          key={v}
          type="button"
          aria-pressed={value === v}
          aria-label={labels[v]}
          onClick={() => onChange(v)}
          className={
            "px-3 py-1.5 transition-colors " +
            (value === v ? "bg-celadon-blue text-on-blue" : "text-foreground hover:bg-highlight")
          }
        >
          {shortLabels ? (
            <>
              <span className="sm:hidden">{shortLabels[v]}</span>
              <span className="hidden sm:inline">{labels[v]}</span>
            </>
          ) : (
            labels[v]
          )}
        </button>
      ))}
    </div>
  );
}
