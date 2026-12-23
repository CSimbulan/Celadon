// The landing page's picture of the app: two browser windows with a phone in front, holding real
// screenshots of example data (made by scripts/landing-screenshots.mts). Everything is sized from
// the picture's own width (cqw), so it keeps its shape at any size. On smaller screens that's wider
// than the screen: the windows run off the right edge, scrolled past the app's menus, and the page
// cuts the picture off at the bottom.

import Image, { type StaticImageData } from "next/image";
import type { CSSProperties, ReactNode } from "react";
import accounts from "./accounts.webp";
import battleFire from "./battle-fire.webp";
import outboxPhone from "./outbox-phone.webp";

/** The picture's shape on a large screen, width over height. The page uses it to fit the picture to the screen. */
export const SHOTS_RATIO = 1.1;

const SHADOW = "shadow-[0_2.5cqw_6cqw_-1cqw_rgb(0_0_0/0.55)]";

/** A browser window: three dots and an address bar over the screenshot. */
function BrowserFrame({ className, children }: { className: string; children: ReactNode }) {
  return (
    <div
      className={`absolute overflow-hidden rounded-[1.3cqw] ring-1 ring-white/30 ${SHADOW} ${className}`}
    >
      <div
        aria-hidden
        className="relative flex h-[2.7cqw] items-center gap-[0.7cqw] bg-[#2c6e5a] px-[1.4cqw]"
      >
        {["bg-[#ff6058]", "bg-[#ffbd2e]", "bg-[#28c940]"].map((dot) => (
          <span key={dot} className={`size-[1cqw] rounded-full ${dot}`} />
        ))}
        <span className="absolute left-1/2 -translate-x-1/2 rounded-[0.5cqw] bg-white/15 px-[7cqw] text-[1.15cqw] leading-[1.8cqw] text-white">
          celadon.one
        </span>
      </div>
      {children}
    </div>
  );
}

function Shot({
  src,
  alt,
  share,
  className = "",
}: {
  src: StaticImageData;
  alt: string;
  share: number;
  className?: string;
}) {
  return (
    <Image
      src={src}
      alt={alt}
      loading="eager"
      placeholder="blur"
      // The picture is up to 59% of a large screen and 155% of a small one; this is `share` of it.
      sizes={`(min-width: 64rem) ${Math.round(59 * share)}vw, ${Math.round(155 * share)}vw`}
      className={`block h-auto w-full ${className}`}
    />
  );
}

export function AppShots() {
  return (
    <div
      className="@container relative w-[155%] lg:aspect-(--ratio) lg:w-full"
      style={{ "--ratio": SHOTS_RATIO } as CSSProperties}
    >
      <BrowserFrame className="top-0 left-[3.3%] w-[92.5%] lg:left-[8%] lg:w-[78%]">
        <Shot
          src={battleFire}
          alt="Fire battle parties: two groups of two accounts, each with six Pokémon, their levels, IVs, moves, tags and backgrounds"
          share={0.85}
          className="-mt-[22.5%] lg:mt-0"
        />
      </BrowserFrame>
      <BrowserFrame className="top-[29cqw] left-[24.8%] w-[92.5%] lg:top-[51%] lg:left-[21.5%] lg:w-[77.5%]">
        <Shot
          src={accounts}
          alt="The Accounts table: eight accounts in groups, with their teams, levels, friend codes, raid passes, coins, Rare Candy and notes"
          share={0.85}
          className="-mt-[19%] lg:mt-0"
        />
      </BrowserFrame>
      <div
        className={`absolute top-[15.2cqw] left-[2.3%] w-[21.8%] lg:top-[49.5%] lg:left-0 lg:w-[20.5%] rounded-[3.6cqw] bg-[#0c1512] p-[0.8cqw] ring-1 ring-[#3c5a50] ${SHADOW}`}
      >
        <div className="overflow-hidden rounded-[2.8cqw] bg-[#8cb88e]">
          <div aria-hidden className="flex h-[2.4cqw] items-center justify-center">
            <span className="h-[1.1cqw] w-[5.5cqw] rounded-full bg-[#0c1512]" />
          </div>
          <Shot
            src={outboxPhone}
            alt="The Outbox on a phone: the Pokémon two accounts will send, with how many of each"
            share={0.19}
          />
        </div>
      </div>
    </div>
  );
}
