// Building blocks for the help text behind each page's and dialog's "?" (`HelpButton` in
// src/client/components/Help.tsx). No hooks or "use client" here, so server pages (Settings,
// Tags, Send Feedback) can build their help too.

import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/** One "?": `title` goes after "About" in the dialog's title; `body` is the explanation. */
export type HelpTopic = { title: string; body: ReactNode };

/** A headed part of a help text. Headings are Title Case and avoid short words (a, the, of…). */
export function HelpSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-1.5">
      <h3 className="text-foreground text-sm font-semibold">{title}</h3>
      {children}
    </section>
  );
}

/** A bulleted list inside a help section. */
export function HelpList({ children }: { children: ReactNode }) {
  return <ul className="flex list-disc flex-col gap-1 pl-5">{children}</ul>;
}

/** A control's label as it reads on screen ("Sort By", "Show bulk accounts"). */
export function Ui({ children }: { children: ReactNode }) {
  return <strong className="text-foreground font-semibold">{children}</strong>;
}

/** A small copy of an icon the text talks about (the grip, the note button), in the text's line. */
export function InlineIcon({ icon: Icon }: { icon: LucideIcon }) {
  return <Icon size={14} aria-hidden className="mx-0.5 inline-block align-[-2px]" />;
}
