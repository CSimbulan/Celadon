// Pieces shared by Home's sections (HomeTab.tsx and HomeTrackers.tsx).

import Link from "next/link";
import type { ReactNode } from "react";

/** A Home section: a heading (linked to from the tiles by `id`), an optional extra, its content. */
export function Section({
  id,
  title,
  extra,
  children,
}: {
  id: string;
  title: string;
  extra?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="flex scroll-mt-20 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={id} className="text-lg font-semibold">
          {title}
        </h2>
        {extra}
      </div>
      {children}
    </section>
  );
}

/** A section with nothing to show. */
export function Empty({ children }: { children: ReactNode }) {
  return (
    <p className="border-border text-muted rounded-xl border border-dashed p-4 text-center text-sm">
      {children}
    </p>
  );
}

/** A small underlined link, for a section's extra ("Open Medals") or "and 3 more". */
export function SectionLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="text-blue-text text-sm font-medium underline hover:decoration-2">
      {children}
    </Link>
  );
}
