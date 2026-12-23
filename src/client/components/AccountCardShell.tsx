"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import type { Team } from "@/lib/teams";
import type { CardSortable } from "./Groups";
import { BANNER_INK, TeamBanner } from "./TeamBanner";
import { TeamEmblem } from "./TeamChip";
import { CeladonGradient } from "./ui";

/**
 * An account's card on the card pages (/battle/fire, the Outbox's Cards view): a header on the
 * team's background with the emblem, name and `actions`, then `children`. Dragged by its header
 * only (GroupedAccountList's `sortable`), so what's inside can have buttons and drags of its own.
 * As wide as its content (w-min): the header's contain-inline-size keeps a long name from
 * widening it. With `href`, the name is a link. With `highlight` (a short description, read out
 * and shown on hover), the card gets a gold border (`HIGHLIGHT_BORDER`).
 */
export function AccountCardShell({
  account,
  sortable: { setNode, style, isDragging, setHandle, handleProps },
  actions,
  href,
  highlight,
  children,
}: {
  account: { name: string; team: Team };
  href?: string;
  highlight?: string | null;
  sortable: CardSortable;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const ink = BANNER_INK[account.team];
  return (
    <li
      ref={setNode}
      style={style}
      aria-label={account.name}
      title={highlight ?? undefined}
      className={
        "bg-surface flex w-min flex-col overflow-hidden rounded-xl border " +
        (highlight ? HIGHLIGHT_BORDER : "border-border ") +
        (isDragging ? "relative z-10 shadow-lg" : "")
      }
    >
      <div
        ref={setHandle}
        {...handleProps}
        className={`relative flex min-h-14 cursor-grab items-center gap-2 px-3 py-2 touch-none contain-inline-size active:cursor-grabbing ${
          ink === "white" ? "text-white" : "text-[#111827]"
        }`}
      >
        <TeamBanner cover size="card" team={account.team} />
        <div className="relative flex min-w-0 flex-1 items-center gap-2">
          <TeamEmblem team={account.team} size={28} outline={ink} />
          <h2
            className={`min-w-0 flex-1 truncate font-semibold ${
              ink === "white"
                ? "[text-shadow:0_1px_2px_rgb(0_0_0/0.6)]"
                : "[text-shadow:0_1px_2px_rgb(255_255_255/0.6)]"
            }`}
          >
            {href ? (
              <Link href={href} className="hover:underline">
                {account.name}
              </Link>
            ) : (
              account.name
            )}
          </h2>
          {highlight && <span className="sr-only">{highlight}</span>}
          {actions}
        </div>
      </div>
      <CeladonGradient />
      <div className="p-1.5">{children}</div>
    </li>
  );
}

/**
 * The gold border of a highlighted card or row (the Outbox's lucky friends of the main account):
 * a 3px gold ring outside a 1px dark gold line, so it doesn't change the card's size and stands
 * out on the sage surface and the page alike.
 */
export const HIGHLIGHT_BORDER = "border-gold-text ring-3 ring-gold ";

/** Icon buttons on a colored header are round like `iconButton`, lit in the header's text color. */
export const HEADER_BUTTON_HOVER =
  "cursor-pointer rounded-full transition-colors hover:bg-current/20 hover:ring-1 hover:ring-current/50";

/** A 32px icon button for a card header: it takes the header's text color. */
export const headerButtonClass = `relative grid size-8 shrink-0 place-items-center ${HEADER_BUTTON_HOVER}`;
