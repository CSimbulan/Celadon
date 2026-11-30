// The dashboard's tabs, in order. `ready` turns a tab on in the navigation once its page exists.

export const DASHBOARD_TABS = [
  { href: "/accounts", label: "General", ready: true },
  { href: "/lucky", label: "Lucky Chart", ready: false },
  { href: "/battle", label: "Battle Parties", ready: false },
  { href: "/trade", label: "Trade Fodder", ready: false },
  { href: "/unown", label: "Unown", ready: false },
  { href: "/medals", label: "Medals", ready: false },
] as const;
