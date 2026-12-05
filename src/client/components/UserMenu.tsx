"use client";

import {
  Menu,
  MenuButton,
  MenuHeading,
  MenuItem,
  MenuItems,
  MenuSection,
  MenuSeparator,
} from "@headlessui/react";
import { Check, LogOut, Monitor, Moon, Settings, Sun, Tags } from "lucide-react";
import Link from "next/link";
import { signOutAction } from "@/app/auth-actions";
import { useTheme } from "@/client/theme";
import { THEME_LABELS, THEMES, type Theme } from "@/lib/theme";

const THEME_ICONS: Record<Theme, typeof Sun> = { light: Sun, dark: Moon, system: Monitor };

/** Initials for an avatar: the first letters of the first two words of the name, or the email. */
export function initials(name: string | null, email: string): string {
  const words = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return email.slice(0, 1).toUpperCase();
  return words
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
}

/**
 * The avatar button at the right of the top bar: Settings, Tags (for notes), the theme (per
 * device) and Sign Out.
 */
export function UserMenu({ name, email }: { name: string | null; email: string }) {
  const [theme, setTheme] = useTheme();
  const item =
    "flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm data-focus:bg-highlight";
  return (
    <Menu>
      <MenuButton
        aria-label="Account Menu"
        className="bg-brand ring-gold focus-visible:outline-brand-text text-on-brand grid size-9 place-items-center rounded-full text-sm font-semibold ring-2 focus-visible:outline-2 focus-visible:outline-offset-2"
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
          <Link href="/tags" className={item}>
            <Tags size={16} aria-hidden />
            Tags
          </Link>
        </MenuItem>
        <MenuSeparator className="bg-border my-1 h-px" />
        <MenuSection>
          <MenuHeading className="text-muted px-3 pt-1 pb-0.5 text-xs font-semibold">
            Theme
          </MenuHeading>
          {THEMES.map((option) => {
            const Icon = THEME_ICONS[option];
            const current = option === theme;
            return (
              <MenuItem key={option}>
                <button
                  type="button"
                  // Headless UI sets role="menuitem" (no aria-checked), so the chosen theme is
                  // marked as the current one instead.
                  aria-current={current ? "true" : undefined}
                  className={item}
                  onClick={() => setTheme(option)}
                >
                  <Icon size={16} aria-hidden />
                  {THEME_LABELS[option]}
                  {current && <Check size={16} aria-hidden className="text-brand-text ml-auto" />}
                </button>
              </MenuItem>
            );
          })}
        </MenuSection>
        <MenuSeparator className="bg-border my-1 h-px" />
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
