"use client";

import { Menu, MenuButton, MenuItem, MenuItems } from "@headlessui/react";
import { LogOut, Settings } from "lucide-react";
import Link from "next/link";
import { signOutAction } from "@/app/auth-actions";

/** Initials for an avatar: the first letters of the first two words of the name, or the email. */
export function initials(name: string | null, email: string): string {
  const words = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return email.slice(0, 1).toUpperCase();
  return words
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
}

/** The avatar button at the right of the top bar, opening Settings and Sign Out. */
export function UserMenu({ name, email }: { name: string | null; email: string }) {
  const item =
    "flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm data-focus:bg-black/5 dark:data-focus:bg-white/10";
  return (
    <Menu>
      <MenuButton
        aria-label="Account Menu"
        className="bg-brand focus-visible:outline-brand grid size-9 place-items-center rounded-full text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        {initials(name, email)}
      </MenuButton>
      <MenuItems
        anchor="bottom end"
        className="border-border bg-surface z-20 mt-2 w-64 rounded-xl border p-1 shadow-lg outline-none"
      >
        <div className="border-border mb-1 border-b px-3 py-2">
          <p className="truncate text-sm font-semibold">{name ?? email}</p>
          <p className="text-muted truncate text-xs">{email}</p>
        </div>
        <MenuItem>
          <Link href="/settings" className={item}>
            <Settings size={16} aria-hidden />
            Settings
          </Link>
        </MenuItem>
        <MenuItem>
          {/* Called directly: a <form> here is gone before it submits (the menu closes on click). */}
          <button type="button" className={item} onClick={() => void signOutAction()}>
            <LogOut size={16} aria-hidden />
            Sign Out
          </button>
        </MenuItem>
      </MenuItems>
    </Menu>
  );
}
