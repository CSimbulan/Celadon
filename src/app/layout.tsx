import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { InlineScript } from "@/client/components/InlineScript";
import { RestoreDeviceSettings } from "@/client/components/RestoreDeviceSettings";
import { SIDE_NAV_SCRIPT } from "@/lib/side-nav";
import { DEFAULT_THEME, THEME_SCRIPT } from "@/lib/theme";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Celadon", template: "%s · Celadon" },
  description: "Manage all your Pokémon GO accounts in one dashboard.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ace1af" },
    { media: "(prefers-color-scheme: dark)", color: "#173229" },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    // data-theme is the default here; the inline script swaps in the theme saved on this device
    // before the first paint (see src/lib/theme.ts), and another marks a closed side nav or
    // section (src/lib/side-nav.ts), hence suppressHydrationWarning.
    <html
      lang="en"
      data-theme={DEFAULT_THEME}
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <InlineScript code={THEME_SCRIPT} />
        {/* Hides a side nav or section closed on this device before the first paint. */}
        <InlineScript code={SIDE_NAV_SCRIPT} />
      </head>
      <body className="flex min-h-full flex-col font-sans">
        <RestoreDeviceSettings />
        {children}
      </body>
    </html>
  );
}
