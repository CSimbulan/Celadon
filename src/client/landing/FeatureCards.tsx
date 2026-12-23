// The landing page's Learn More cards: what Celadon tracks, each with a picture from the game.

import { Check } from "lucide-react";
import Image from "next/image";
import type { ReactNode } from "react";
import { TeamEmblem } from "@/client/components/TeamChip";
import { medalImage, pokemonImage } from "@/lib/game-images";
import { LuckySymbol, TradeSymbol } from "./GameSymbols";
import raid from "./raid.webp";

/** The size pictures are asked for, in CSS pixels: a little over the largest they're shown at. */
const PICTURE = 144;

/** A picture that's only decoration (the card's title says what it is). */
function Picture({ src, className = "h-full" }: { src: string; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- Cloudinary sizes it (src/lib/game-images.ts)
    <img src={src} alt="" loading="lazy" className={`w-auto object-contain ${className}`} />
  );
}

const pokemon = (fileName: string) => pokemonImage(fileName, PICTURE);

/** A Pokémon on the Wishlist card: checked off, or still missing (a silhouette, an empty circle). */
function Wanted({ fileName, owned }: { fileName: string; owned: boolean }) {
  return (
    <span className="relative flex h-[66%]">
      <Picture
        src={pokemon(fileName)}
        className={`h-full ${owned ? "" : "opacity-45 brightness-0"}`}
      />
      <span
        className={`absolute -right-2 -bottom-2 grid size-7 place-items-center rounded-full border-[2.5px] 2xl:size-8 ${
          owned ? "border-white bg-[#2f9e5b] text-white" : "border-muted bg-surface border-dashed"
        }`}
      >
        {owned && <Check strokeWidth={4} className="size-4" />}
      </span>
    </span>
  );
}

/** `short` is for phones, where each card is a row in a list: it takes two lines there. */
const FEATURES: { title: string; text: string; short: string; picture: ReactNode }[] = [
  {
    title: "Accounts",
    text: "Every account at a glance: team, level, raid passes, Max Particles, coins, Rare Candy.",
    short: "Teams, levels, passes and coins at a glance.",
    picture: (
      <span className="flex items-center gap-1">
        {(["MYSTIC", "VALOR", "INSTINCT"] as const).map((team) => (
          <TeamEmblem key={team} team={team} size={76} />
        ))}
      </span>
    ),
  },
  {
    title: "Lucky Chart",
    text: "Which of your accounts are lucky friends with each other.",
    short: "Which accounts are lucky friends.",
    // Two friends, one on each side of the game's Lucky symbol.
    picture: (
      <span className="flex h-full items-end justify-center">
        <Picture src={pokemon("pm25.icon.png")} className="z-1 -mr-5 h-[68%]" />
        <LuckySymbol className="h-full" />
        <Picture src={pokemon("pm133.icon.png")} className="z-1 -ml-5 h-[62%]" />
      </span>
    ),
  },
  {
    title: "Battle Parties",
    text: "A party per type, so you know which account needs work.",
    short: "A party per type, so you know who needs work.",
    picture: (
      <span className="flex h-full items-end justify-center">
        <Picture src={pokemon("pm6.fMEGA_Y.icon.png")} className="z-1 -mr-4 h-[80%]" />
        <Image src={raid} alt="" className="h-[92%] w-auto self-center" />
      </span>
    ),
  },
  {
    title: "Outbox",
    text: "The Pokémon each alt account will send to your main.",
    short: "The Pokémon each alt will send to your main.",
    // Dragonite, shiny and dressed for Fashion Week: the kind worth trading over.
    picture: (
      <span className="flex h-full items-end justify-center">
        <Picture src={pokemon("pm149.cFALL_2023.s.icon.png")} className="z-1 -mr-5 h-[92%]" />
        <TradeSymbol className="h-full" />
      </span>
    ),
  },
  {
    title: "Wishlist",
    text: "The Pokémon every account should have, and who still needs them.",
    short: "Which Pokémon each account still needs.",
    picture: (
      <span className="flex h-full items-center justify-center gap-3">
        <Wanted fileName="pm383.icon.png" owned />
        <Wanted fileName="pm150.icon.png" owned />
        <Wanted fileName="pm384.icon.png" owned={false} />
      </span>
    ),
  },
  {
    title: "Unown Tracker",
    text: "Which Unown letters each account still needs.",
    short: "Which letters each account still needs.",
    // Unown is almost black: a pale edge keeps it clear of the dark card.
    picture: (
      <Picture
        src={pokemon("pm201.fUNOWN_A.icon.png")}
        className="h-full [filter:drop-shadow(0_0_1px_#fff)_drop-shadow(0_0_6px_#ace1af)]"
      />
    ),
  },
  {
    title: "Medals",
    text: "Medal tiers and progress for every account.",
    short: "Medal tiers and progress for every account.",
    // Jogger in front, with a medal tucked behind it on each side. Medals are see-through inside
    // their rings, so Jogger gets a middle in the card's color to hide the other two's edges.
    picture: (
      <span className="flex h-full items-center justify-center">
        <Picture src={medalImage("SCIENTIST", "SILVER", PICTURE)!} className="-mr-5 h-[76%]" />
        <Picture
          src={medalImage("JOGGER", "PLATINUM", PICTURE)!}
          className="z-1 h-full bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--surface)_75%,var(--background))_92%,transparent_93%)]"
        />
        <Picture
          src={medalImage("MEGA_EVOLUTION_GURU", "GOLD", PICTURE)!}
          className="-ml-5 h-[76%]"
        />
      </span>
    ),
  },
];

export function FeatureCards() {
  return (
    <ul className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-center sm:gap-6">
      {FEATURES.map(({ title, text, short, picture }) => (
        <li
          key={title}
          className="border-border from-surface to-[color-mix(in_oklab,var(--surface)_55%,var(--background))] grid min-h-20 grid-cols-[7rem_1fr] items-center gap-3.5 rounded-2xl border bg-linear-160 px-3 py-2 sm:flex sm:flex-col sm:gap-6 sm:rounded-3xl sm:px-6 sm:py-8 sm:text-center sm:w-[calc(50%-0.75rem)] lg:w-[calc(33.333%-1rem)] xl:w-[calc(25%-1.125rem)] 2xl:py-11"
        >
          <span className="flex h-28 items-center justify-center max-sm:[zoom:0.43] drop-shadow-[0_8px_10px_rgb(0_0_0/0.4)] 2xl:h-34">
            {picture}
          </span>
          <div>
            <h3 className="font-semibold tracking-tight sm:text-2xl 2xl:text-3xl">{title}</h3>
            <p className="text-muted text-sm text-balance sm:mt-2 sm:text-base sm:text-pretty 2xl:text-lg">
              <span className="sm:hidden">{short}</span>
              <span className="max-sm:hidden">{text}</span>
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
