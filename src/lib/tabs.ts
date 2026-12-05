// The dashboard's tabs, in order. `ready` turns a tab on in the navigation once its page exists.

export const DASHBOARD_TABS = [
  { href: "/home", label: "Home", ready: true },
  { href: "/accounts", label: "Accounts", ready: true },
  { href: "/lucky", label: "Lucky", ready: true },
  { href: "/battle", label: "Battle Parties", ready: true },
  { href: "/outbox", label: "Outbox", ready: true },
  { href: "/wishlist", label: "Wishlist", ready: true },
  { href: "/unown", label: "Unown", ready: true },
  { href: "/medals", label: "Medals", ready: true },
  { href: "/gyms", label: "Gyms", ready: true },
] as const;
