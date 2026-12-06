import Link from "next/link";
import { redirect } from "next/navigation";
import { Alert, button } from "@/client/components/ui";
import { HOME_PATH } from "@/lib/return-path";
import { TEAM_INFO, TEAMS } from "@/lib/teams";
import { signedInUserId } from "@/server/auth/session";
import { TeamEmblem } from "@/client/components/TeamChip";

// The landing page for signed-out visitors; signed-in people go straight to the dashboard.

const FEATURES = [
  { title: "Home", text: "What needs doing: overdue, due soon and high priority notes, by tag." },
  {
    title: "Accounts",
    text: "Every account at a glance: team, level, raid passes, Max Particles, coins.",
  },
  { title: "Lucky Chart", text: "Which of your accounts are lucky friends with each other." },
  { title: "Battle Parties", text: "A party per type, so you know which account needs work." },
  { title: "Outbox", text: "The Pokémon each alt account will send to your main." },
  { title: "Wishlist", text: "The Pokémon every account should have, and who still needs them." },
  { title: "Unown Tracker", text: "Which Unown letters each account still needs." },
  { title: "Medals", text: "Medal tiers and progress for every account." },
  { title: "Gyms", text: "Which gyms each account holds, and for how long." },
];

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ deleted?: string }>;
}) {
  if (await signedInUserId()) redirect(HOME_PATH);
  const { deleted } = await searchParams;
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-12 px-4 py-12 sm:px-6 sm:py-20">
      <section className="flex flex-col gap-6">
        {deleted === "1" && (
          <Alert tone="success">Your Celadon account and everything in it were deleted.</Alert>
        )}
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- a tiny static SVG */}
          <img src="/icon.svg" alt="" width={40} height={40} />
          <span className="text-xl font-semibold tracking-tight">Celadon</span>
        </div>
        <h1 className="max-w-2xl text-4xl font-bold tracking-tight text-balance sm:text-5xl">
          All your Pokémon GO accounts in one dashboard
        </h1>
        <p className="text-muted max-w-xl text-lg">
          Track teams, levels, friend codes, lucky friends, battle parties, trades, wishlists,
          Unown, medals and gyms across every account you play, with notes that keep your priorities
          in view.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href="/signup" className={button.brand}>
            Create Account
          </Link>
          <Link href="/signin" className={button.neutral}>
            Sign In
          </Link>
        </div>
        <ul className="flex flex-wrap gap-2" aria-label="Teams">
          {TEAMS.map((team) => (
            <li
              key={team}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium"
              style={{ background: TEAM_INFO[team].background, color: TEAM_INFO[team].text }}
            >
              <TeamEmblem team={team} size={18} />
              {TEAM_INFO[team].label}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="features" className="flex flex-col gap-4">
        <h2 id="features" className="text-2xl font-semibold tracking-tight">
          What You Can Track
        </h2>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature) => (
            <li key={feature.title} className="border-border bg-surface rounded-xl border p-5">
              <h3 className="font-semibold">{feature.title}</h3>
              <p className="text-muted mt-1 text-sm">{feature.text}</p>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
