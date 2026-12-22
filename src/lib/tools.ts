// The Tools menu (top bar, after the tabs): smaller pages that aren't used as often. Each tool
// shows every account, or one account or group at `<href>/<id>` (see scope-path.ts). `/tools`
// itself lists them.

export const TOOLS_HREF = "/tools";

export const TOOLS = [
  {
    href: "/tools/risingstar",
    label: "Rising Star Tracker",
    description: "Check off the raid bosses each account has beaten.",
  },
] as const;
