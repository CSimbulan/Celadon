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
import {
  Check,
  ChevronDown,
  LogOut,
  MessageSquare,
  Monitor,
  Moon,
  Settings,
  Sun,
  Tags,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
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
 * The avatar button at the right of the top bar: Settings, Tags (for notes), Send Feedback, the
 * theme (per device) and Sign Out.
 */
export function UserMenu({ name, email }: { name: string | null; email: string }) {
  const [theme, setTheme] = useTheme();
  // Send Feedback notes the page it was opened on (to fill in the area and the report).
  const pathname = usePathname();
  const feedbackHref =
    pathname && pathname !== "/feedback"
      ? `/feedback?from=${encodeURIComponent(pathname)}`
      : "/feedback";
  const item =
    "flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm data-focus:bg-highlight";
  return (
    <Menu>
      {/* One button: the avatar, then (on desktop widths) the name and an arrow. */}
      <MenuButton
        aria-label="Account Menu"
        className="hover:bg-highlight/60 data-focus:bg-highlight/60 data-open:bg-highlight/60 flex items-center gap-2 rounded-full p-0.5 outline-none transition-colors lg:pr-3"
      >
        <span className="bg-brand ring-gold text-on-brand grid size-9 shrink-0 place-items-center rounded-full text-sm font-semibold ring-2">
          {initials(name, email)}
        </span>
        <span className="hidden max-w-48 truncate text-sm font-medium lg:inline">
          {name ?? email}
        </span>
        <ChevronDown size={16} aria-hidden className="text-muted hidden shrink-0 lg:block" />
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
        <MenuItem>
          <Link href={feedbackHref} className={item}>
            <MessageSquare size={16} aria-hidden />
            Send Feedback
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
