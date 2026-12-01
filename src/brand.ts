// Celadon's theme colors. Keep in step with the tokens in src/app/globals.css.
export const BRAND = {
  name: "Celadon",
  /** The celadon green (#ACE1AF): the light page, dark-mode main buttons and badges. */
  celadon: "#ace1af",
  /** Deep celadon green behind white text (light-mode main buttons, emails, the logo tile). */
  primary: "#2c6e5a",
  primaryHover: "#245c4b",
  onPrimary: "#ffffff",
  /** Brand-colored text on the surface color (email heading). */
  primaryText: "#123d30",
  /** Celadon blue behind dark text (dialog save buttons). */
  blue: "#a3d5e4",
  blueHover: "#8ccbdf",
  onBlue: "#0f2a36",
  /** Gold accents, with dark text on top (never white). */
  gold: "#d4af37",
  onGold: "#2a1f00",
} as const;

/** Page colors per scheme, for the contrast test and the browser theme color. */
export const SURFACES = {
  light: {
    background: "#ace1af",
    surface: "#8cb88e",
    field: "#ffffff",
    foreground: "#13201c",
    muted: "#2c3d36",
    button: { fill: "#2c6e5a", hover: "#245c4b", text: "#ffffff" },
    brandText: "#123d30",
    blueText: "#0f3b50",
    goldText: "#463504",
    dangerText: "#701a1a",
  },
  dark: {
    background: "#173229",
    surface: "#10211c",
    field: "#10211c",
    foreground: "#e5efeb",
    muted: "#a8bcb4",
    button: { fill: "#ace1af", hover: "#94d398", text: "#14301f" },
    brandText: "#ace1af",
    blueText: "#a3d5e4",
    goldText: "#e3c46a",
    dangerText: "#fca5a5",
  },
} as const;
