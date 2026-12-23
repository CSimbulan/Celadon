import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { CSSProperties } from "react";
import { LANDING_GLOW, LANDING_GRADIENT } from "@/brand";
import { LogoMark } from "@/client/components/Logo";
import { Alert } from "@/client/components/ui";
import { AppShots, SHOTS_RATIO } from "@/client/landing/AppShots";
import { FeatureCards } from "@/client/landing/FeatureCards";
import { HOME_PATH } from "@/lib/return-path";
import { signedInUserId } from "@/server/auth/session";

// The landing page for signed-out visitors; signed-in people go straight to the dashboard. The
// first section fills the screen (the words on the left and the app on the right, or the app below
// the words on smaller screens), and Learn More scrolls to the cards. `data-landing` gives it its own deep green, whatever the theme
// (globals.css).

const BACKGROUND =
  `radial-gradient(60vw 75vh at 78% 40%, ${LANDING_GLOW} 0, transparent 70%), ` +
  `linear-gradient(120deg, ${LANDING_GRADIENT.join(", ")})`;

/** The app's picture on a large screen: as wide as fits beside the words and above Learn More. */
const SHOTS_WIDTH = `min(59vw, calc((100svh - 8.5rem) * ${SHOTS_RATIO}))`;

const pill =
  "inline-flex items-center justify-center rounded-full border py-3 text-base font-semibold " +
  "transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-text sm:px-7 sm:py-3.5 2xl:px-9 2xl:py-4 2xl:text-lg";

/** The gradient, with faint rings like the logo's: it fills the screen and stays put, so both
 * sections scroll over it. */
function Background() {
  return (
    <div
      aria-hidden
      className="fixed inset-x-0 top-0 -z-10 h-lvh overflow-hidden"
      style={{ background: BACKGROUND }}
    >
      <svg
        viewBox="0 0 100 100"
        fill="none"
        strokeWidth="0.25"
        className="stroke-brand/20 lg:stroke-brand/30 absolute top-[18%] -right-[62vw] w-[155vw] lg:-top-[14%] lg:-right-[12%] lg:h-[125%] lg:w-auto"
      >
        <circle cx="50" cy="50" r="48" />
        <circle cx="50" cy="50" r="36" />
        <circle cx="50" cy="50" r="14" />
        <path d="M2 50h34M64 50h34" />
      </svg>
    </div>
  );
}

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ deleted?: string }>;
}) {
  if (await signedInUserId()) redirect(HOME_PATH);
  const { deleted } = await searchParams;
  return (
    <main data-landing className="relative isolate flex-1">
      <Background />
      <section className="flex min-h-svh flex-col overflow-hidden px-5 pt-5 pb-2 sm:px-8 sm:pt-8 lg:grid lg:h-svh lg:min-h-150 lg:grid-cols-[minmax(0,1fr)_auto] lg:grid-rows-[minmax(0,1fr)_auto] lg:gap-x-[3vw] lg:overflow-visible lg:pt-10 lg:pr-[1.5vw] lg:pb-4 lg:pl-[5vw]">
        <div className="flex flex-col">
          <div className="flex items-center gap-3">
            <LogoMark size={42} />
            <span className="text-2xl font-bold tracking-tight">Celadon</span>
          </div>
          {deleted === "1" && (
            <Alert tone="success" className="mt-6">
              Your Celadon account and everything in it were deleted.
            </Alert>
          )}
          <div className="mt-6 sm:mt-10 lg:my-auto">
            <h1 className="text-[2.05rem] leading-[1.08] font-bold tracking-tight text-balance sm:text-5xl lg:text-[clamp(2.25rem,3.7vw,5rem)]">
              All your Pokémon GO accounts in <span className="text-brand-text">one dashboard</span>
            </h1>
            <p className="text-muted mt-3 max-w-[34rem] text-base text-balance sm:mt-6 sm:text-lg sm:leading-relaxed sm:text-pretty 2xl:max-w-[40rem] 2xl:text-2xl 2xl:leading-relaxed">
              Track teams, levels, lucky friends, battle parties, trades and medals across every
              account you play
              <span className="max-sm:hidden">, with notes that keep your priorities in view</span>.
            </p>
            <div className="mt-5 grid grid-cols-[1.35fr_1fr] gap-2.5 sm:mt-8 sm:flex sm:flex-wrap sm:gap-3.5">
              <Link
                href="/signup"
                className={`${pill} bg-brand text-on-brand hover:bg-brand-hover border-transparent`}
              >
                Create Account
              </Link>
              <Link
                href="/signin"
                className={`${pill} border-blue-text text-foreground hover:bg-highlight`}
              >
                Log In
              </Link>
            </div>
          </div>
        </div>
        <div
          // On smaller screens it takes the rest of the screen, runs off the right edge, and fades
          // out above Learn More.
          className="-mx-5 mt-5 min-h-52 flex-1 max-lg:mask-b-from-[calc(100%-5rem)] sm:-mx-8 sm:mt-8 lg:m-0 lg:min-h-0 lg:w-(--shots) lg:self-center"
          style={{ "--shots": SHOTS_WIDTH } as CSSProperties}
        >
          <AppShots />
        </div>
        <div className="flex flex-col items-center lg:relative lg:col-span-2 lg:-mr-[1.5vw] lg:-ml-[5vw] lg:h-18 lg:justify-center">
          <a
            href="#features"
            className="group text-brand-text focus-visible:outline-brand-text flex items-center gap-1 rounded-lg px-4 py-1 lg:flex-col lg:gap-0 font-semibold focus-visible:outline-2"
          >
            <span className="group-hover:underline">Learn More</span>
            <ChevronDown
              size={26}
              aria-hidden
              className="transition-transform motion-safe:group-hover:translate-y-1"
            />
          </a>
          <p className="text-muted text-center text-xs sm:text-sm lg:absolute lg:top-2 lg:right-[2.5vw]">
            Screenshots show example data, not real accounts.
          </p>
        </div>
      </section>

      <section
        id="features"
        aria-labelledby="features-title"
        className="mx-auto flex max-w-[112rem] flex-col justify-center gap-4 px-5 py-5 max-sm:min-h-svh sm:gap-10 sm:px-8 sm:py-16 lg:min-h-svh lg:px-[5vw] 2xl:gap-14"
      >
        <h2
          id="features-title"
          className="text-center text-[1.7rem] font-bold tracking-tight text-balance sm:text-4xl lg:text-5xl 2xl:text-6xl"
        >
          Every Account, Covered
        </h2>
        <FeatureCards />
      </section>
    </main>
  );
}
