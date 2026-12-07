"use client";

// Home's tracker sections: a summary of each tracker tab (Lucky Chart, Battle Parties, Wishlist,
// Unown, Medals, Gyms), in tab order. Each loads its tab's own query, and only while it's shown,
// so it shares the cache with that tab. The summaries themselves are in src/lib/home-trackers.ts.

import { useQuery } from "@apollo/client/react";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { partyTypeLabel } from "@/lib/battle";
import { HOME_SECTION_INFO, type HomeSection } from "@/lib/home";
import {
  battleSummary,
  gymSummary,
  luckySummary,
  medalSummary,
  unownSummary,
  wishlistSummary,
} from "@/lib/home-trackers";
import { TIER_INFO } from "@/lib/medals";
import { tabHref } from "@/lib/scope-path";
import { formatCoordinates, formatTimeInGym } from "@/lib/gyms";
import { UNOWN_LETTERS } from "@/lib/unown";
import {
  BattlePartiesQuery,
  GymsQuery,
  LuckyChartQuery,
  MedalsQuery,
  UnownQuery,
  WishlistQuery,
} from "../operations";
import { Empty, Section, SectionLink } from "./HomeParts";
import { InlineLoading } from "./Loading";
import { Alert } from "./ui";

/** How many rows a tracker section lists before "and N more". */
const LIMIT = 8;

const number = new Intl.NumberFormat("en");
const plural = (n: number, word: string) => `${number.format(n)} ${word}${n === 1 ? "" : "s"}`;

type Props = {
  /** Home's accounts for the trackers (see trackerAccounts): only their data is summarized. */
  accounts: readonly { id: string }[];
  now: number;
};

export function TrackerSections({
  shown,
  accounts,
  now,
}: Props & { shown: (section: HomeSection) => boolean }) {
  return (
    <>
      {shown("LUCKY") && <LuckySection accounts={accounts} now={now} />}
      {shown("BATTLE") && <BattleSection accounts={accounts} now={now} />}
      {shown("WISHLIST") && <WishlistSection accounts={accounts} now={now} />}
      {shown("UNOWN") && <UnownSection accounts={accounts} now={now} />}
      {shown("MEDALS") && <MedalsSection accounts={accounts} now={now} />}
      {shown("GYMS") && <GymsSection accounts={accounts} now={now} />}
    </>
  );
}

/** A tracker section: its heading, a link to the tab, and loading and error states. */
function TrackerSection({
  section,
  tab,
  tabLabel,
  loading,
  error,
  children,
}: {
  section: HomeSection;
  tab: string;
  tabLabel: string;
  loading: boolean;
  error: Error | undefined;
  children: ReactNode;
}) {
  const href = tabHref(tab, usePathname());
  const info = HOME_SECTION_INFO[section];
  return (
    <Section
      id={info.anchor}
      title={info.label}
      extra={<SectionLink href={href}>Open {tabLabel}</SectionLink>}
    >
      {error ? (
        <Alert tone="error">
          Couldn&apos;t load {tabLabel}: {error.message}
        </Alert>
      ) : loading ? (
        <InlineLoading label={`Loading ${tabLabel}`} />
      ) : (
        children
      )}
    </Section>
  );
}

/** Rows of a summary, the first LIMIT of them, then "and N more" linking to the tab. */
function Rows<T>({
  label,
  items,
  more,
  render,
}: {
  label: string;
  items: readonly T[];
  more: string;
  render: (item: T) => { key: string; main: ReactNode; side: ReactNode; href?: string };
}) {
  const extra = items.length - LIMIT;
  return (
    <div className="flex flex-col gap-2">
      <ul className="border-border divide-border divide-y rounded-xl border" aria-label={label}>
        {items.slice(0, LIMIT).map((item) => {
          const row = render(item);
          return (
            <li
              key={row.key}
              className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3 py-2"
            >
              <span className="min-w-0 font-medium">
                {row.href ? <SectionLink href={row.href}>{row.main}</SectionLink> : row.main}
              </span>
              <span className="text-muted text-sm">{row.side}</span>
            </li>
          );
        })}
      </ul>
      {extra > 0 && (
        <p className="text-sm">
          <SectionLink href={more}>and {extra} more</SectionLink>
        </p>
      )}
    </div>
  );
}

/** The ids of Home's accounts, to pick them out of a tab's query. */
const idSet = (accounts: readonly { id: string }[]) => new Set(accounts.map((a) => a.id));

function LuckySection({ accounts }: Props) {
  const { data, loading, error } = useQuery(LuckyChartQuery);
  const pathname = usePathname();
  const ids = idSet(accounts);
  const all = data?.me.accounts ?? [];
  const main = all.find((a) => a.main) ?? null;
  const summary = luckySummary(
    all.filter((a) => ids.has(a.id)),
    data?.me.luckyPairs ?? [],
    main,
  );
  return (
    <TrackerSection
      section="LUCKY"
      tab="/lucky"
      tabLabel="Lucky Chart"
      loading={loading && !data}
      error={error}
    >
      <p className="text-muted text-sm">
        {main
          ? `Accounts that aren't lucky friends with ${main.name}, your main account.`
          : "Accounts with no lucky friends yet. Mark a main account on Accounts to see who isn't lucky friends with it."}
      </p>
      {summary.missing.length === 0 ? (
        <Empty>
          {main
            ? `Every account here is lucky friends with ${main.name}.`
            : "Every account here has a lucky friend."}
        </Empty>
      ) : (
        <Rows
          label="Not lucky friends"
          items={summary.missing}
          more={tabHref("/lucky", pathname)}
          render={(a) => ({ key: a.id, main: a.name, href: `/lucky/${a.id}`, side: null })}
        />
      )}
    </TrackerSection>
  );
}

function BattleSection({ accounts }: Props) {
  const { data, loading, error } = useQuery(BattlePartiesQuery);
  const pathname = usePathname();
  const ids = idSet(accounts);
  const rows = battleSummary((data?.me.accounts ?? []).filter((a) => ids.has(a.id)));
  return (
    <TrackerSection
      section="BATTLE"
      tab="/battle"
      tabLabel="Battle Parties"
      loading={loading && !data}
      error={error}
    >
      <p className="text-muted text-sm">
        Party types each account hasn&apos;t made yet, hasn&apos;t ranked, or ranked C or D.
      </p>
      {rows.length === 0 ? (
        <Empty>Every party here is ranked B or better.</Empty>
      ) : (
        <Rows
          label="Parties that need work"
          items={rows}
          more={tabHref("/battle", pathname)}
          render={({ account, types }) => ({
            key: account.id,
            main: account.name,
            href: `/battle/${account.id}`,
            side:
              types.length > 4
                ? `${types.length} types need work`
                : types.map(partyTypeLabel).join(", "),
          })}
        />
      )}
    </TrackerSection>
  );
}

function WishlistSection({ accounts }: Props) {
  const { data, loading, error } = useQuery(WishlistQuery);
  const pathname = usePathname();
  const ids = idSet(accounts);
  const summary = wishlistSummary(
    data?.me.wishlistColumns ?? [],
    (data?.me.accounts ?? []).filter((a) => ids.has(a.id)),
  );
  return (
    <TrackerSection
      section="WISHLIST"
      tab="/wishlist"
      tabLabel="Wishlist"
      loading={loading && !data}
      error={error}
    >
      <p className="text-muted text-sm">
        {summary.total > 0
          ? `${number.format(summary.total)} ${summary.total === 1 ? "box" : "boxes"} still needed (Needs and Replace), by Pokémon.`
          : "What your accounts still need, by Pokémon."}
      </p>
      {summary.columns.length === 0 ? (
        <Empty>Nothing left to find on the Wishlist.</Empty>
      ) : (
        <Rows
          label="Pokémon still needed"
          items={summary.columns}
          more={tabHref("/wishlist", pathname)}
          render={({ column, accounts: wanting, boxes }) => ({
            key: column.id,
            main:
              column.label ||
              `${column.pokemon.shiny ? "Shiny " : ""}${column.pokemon.pokemon?.name ?? "Unknown Pokémon"}`,
            side: `${plural(wanting, "account")}${boxes > wanting ? `, ${boxes} boxes` : ""}`,
          })}
        />
      )}
    </TrackerSection>
  );
}

function UnownSection({ accounts }: Props) {
  const { data, loading, error } = useQuery(UnownQuery);
  const pathname = usePathname();
  const ids = idSet(accounts);
  const rows = unownSummary((data?.me.accounts ?? []).filter((a) => ids.has(a.id)));
  return (
    <TrackerSection
      section="UNOWN"
      tab="/unown"
      tabLabel="Unown"
      loading={loading && !data}
      error={error}
    >
      <p className="text-muted text-sm">
        Letters each account has no Unown of yet (any kind), closest to all {UNOWN_LETTERS.length}{" "}
        first.
      </p>
      {rows.length === 0 ? (
        <Empty>Every account here has every letter.</Empty>
      ) : (
        <Rows
          label="Unown letters missing"
          items={rows}
          more={tabHref("/unown", pathname)}
          render={({ account, missing }) => ({
            key: account.id,
            main: account.name,
            href: `/unown/${account.id}`,
            side:
              missing.length <= 8
                ? `Missing ${missing.join(" ")}`
                : `Missing ${missing.length} letters`,
          })}
        />
      )}
    </TrackerSection>
  );
}

function MedalsSection({ accounts }: Props) {
  const { data, loading, error } = useQuery(MedalsQuery);
  const pathname = usePathname();
  const ids = idSet(accounts);
  const rows = medalSummary(
    data?.me.medals ?? [],
    (data?.me.accounts ?? []).filter((a) => ids.has(a.id)),
  );
  return (
    <TrackerSection
      section="MEDALS"
      tab="/medals"
      tabLabel="Medals"
      loading={loading && !data}
      error={error}
    >
      <p className="text-muted text-sm">Medals closest to their next tier.</p>
      {rows.length === 0 ? (
        <Empty>No medal counts to go on yet. Enter counts on the Medals tab.</Empty>
      ) : (
        <Rows
          label="Medals closest to the next tier"
          items={rows}
          more={tabHref("/medals", pathname)}
          render={(r) => ({
            key: `${r.account.id}:${r.medal.id}`,
            main: `${r.account.name} · ${r.medal.name}`,
            href: `/medals/${r.account.id}`,
            side: `${number.format(r.target - r.progress)} to ${TIER_INFO[r.tier].label} (${Math.floor(r.fraction * 100)}%)`,
          })}
        />
      )}
    </TrackerSection>
  );
}

function GymsSection({ accounts, now }: Props) {
  const { data, loading, error } = useQuery(GymsQuery);
  const pathname = usePathname();
  const names = new Map((data?.me.accounts ?? []).map((a) => [a.id, a.name]));
  const summary = gymSummary(data?.me.gyms ?? [], accounts);
  return (
    <TrackerSection
      section="GYMS"
      tab="/gyms"
      tabLabel="Gyms"
      loading={loading && !data}
      error={error}
    >
      <p className="text-muted text-sm">
        {summary.total > 0
          ? `${number.format(summary.total)} Pokémon in gyms on ${plural(summary.accounts, "account")}, longest held first.`
          : "Where your accounts have Pokémon in gyms."}
      </p>
      {summary.total === 0 ? (
        <Empty>No Pokémon in gyms right now.</Empty>
      ) : (
        <Rows
          label="Pokémon in gyms"
          items={summary.longest}
          more={tabHref("/gyms", pathname)}
          render={(g) => ({
            key: g.id,
            main: `${names.get(g.accountId) ?? ""} · ${g.name || formatCoordinates(g.latitude, g.longitude)}`,
            href: `/gyms/${g.accountId}`,
            side: `In for ${formatTimeInGym(new Date(g.addedAt), new Date(now)).long}`,
          })}
        />
      )}
    </TrackerSection>
  );
}
