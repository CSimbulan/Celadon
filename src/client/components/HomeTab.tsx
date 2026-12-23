"use client";

import { useMutation, useQuery } from "@apollo/client/react";
import { Settings2 } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMemo, useState, type ReactNode } from "react";
import type { HomeQuery as HomeData, NoteFieldsFragment } from "@/gql/graphql";
import {
  accountTotals,
  DUE_SOON_DAYS,
  groupHomeNotes,
  HOME_SECTION_INFO,
  HOME_SECTIONS,
  STALE_DAYS,
  staleAccounts,
  type HomeSection,
  type HomeSettings,
} from "@/lib/home";
import { TRACKED_COUNTS, type TrackedCount } from "@/lib/accounts";
import { NOTE_TAB_INFO, NOTE_TABS, type NoteTab } from "@/lib/notes";
import { trackerAccounts } from "@/lib/home-trackers";
import { tabHref } from "@/lib/scope-path";
import { timeAgo } from "@/lib/updated";
import { HomeQuery, UpdateHomeSettingsMutation } from "../operations";
import { customizeHomeHelp, homeHelp } from "../help/home";
import { Dialog } from "./Dialog";
import { HeadingRow } from "./Help";
import { Empty, Section } from "./HomeParts";
import { TrackerSections } from "./HomeTrackers";
import { useGroupInfo } from "./Groups";
import { Loading } from "./Loading";
import { NoteItem } from "./Notes";
import { TagChip, useNoteTags, type NoteTag } from "./NoteTags";
import { usePageScope } from "./Scope";
import { WorkingOnSection } from "./WorkingOn";
import { Alert, button } from "./ui";

const COUNT_LABELS: Record<TrackedCount, string> = {
  coins: "Coins",
  raidPasses: "Raid Passes",
  remoteRaidPasses: "Remote Raid Passes",
  maxParticles: "Max Particles",
  rareCandy: "Rare Candy",
  rareCandyXl: "Rare Candy XL",
};
// Coins first: the count people check most.
const SUMMARY_COUNTS: TrackedCount[] = ["coins", ...TRACKED_COUNTS.filter((k) => k !== "coins")];

const number = new Intl.NumberFormat("en");

type Account = HomeData["me"]["accounts"][number];

/**
 * Home: what needs doing. Currently Working On (pinned notes, on the owner's boards), count
 * tiles, then open notes that are overdue or due soon, High ones,
 * each tag's notes, and a summary of the accounts. Which sections, tabs and tags show by default is
 * saved on the owner (Customize Home); the tab chips change it for this visit only. With `scopeId`
 * (/home/<id>, from the side nav) everything is for that account or group.
 */
export function HomeTab({ scopeId }: { scopeId?: string } = {}) {
  const { data, loading, error } = useQuery(HomeQuery);
  const tags = useNoteTags();
  const pathname = usePathname();
  const [customizing, setCustomizing] = useState(false);
  const [tabsShown, setTabsShown] = useState<NoteTab[] | null>(null);
  const [showHiddenTags, setShowHiddenTags] = useState(false);
  // When the page was drawn, for what's overdue and how long ago counts changed.
  const [now] = useState(() => Date.now());

  const me = data?.me;
  const accounts = useMemo(() => me?.accounts ?? [], [me?.accounts]);
  const groupInfo = useGroupInfo(me?.groups, me?.accounts);
  const pageScope = usePageScope({
    scopeId,
    all: me?.accounts,
    unscoped: accounts,
    groups: me?.groups,
    groupInfo,
  });
  const settings: HomeSettings = me?.homeSettings ?? {
    hiddenSections: [],
    hiddenTabs: [],
    hiddenTagIds: [],
  };
  const savedTabs = NOTE_TABS.filter((t) => !settings.hiddenTabs.includes(t));
  const shownTabs = tabsShown ?? savedTabs;
  const tabsChanged = tabsShown !== null && !sameSet(tabsShown, savedTabs);
  const sectionShown = (s: HomeSection) => !settings.hiddenSections.includes(s);

  const notes = useMemo(() => {
    if (!me || !pageScope.scoped) return me?.notes ?? [];
    const ids = new Set(pageScope.shown.map((a) => a.id));
    return me.notes.filter((n) => ids.has(n.accountId));
  }, [me, pageScope.scoped, pageScope.shown]);
  const groups = useMemo(
    () => groupHomeNotes(notes, { shownTabs: new Set(shownTabs), now }),
    [notes, shownTabs, now],
  );
  const stale = useMemo(() => staleAccounts(pageScope.shown, now), [pageScope.shown, now]);
  const names = new Map(accounts.map((a) => [a.id, a.name]));

  const hiddenTags = new Set(settings.hiddenTagIds);
  const tagCards = tags.filter((t) => (groups.byTag.get(t.id)?.length ?? 0) > 0);
  const shownTagCards = tagCards.filter((t) => showHiddenTags || !hiddenTags.has(t.id));
  const hiddenWithNotes = tagCards.filter((t) => hiddenTags.has(t.id)).length;

  const list = (items: NoteFieldsFragment[], label: string) => (
    <ul className="flex flex-col gap-2" aria-label={label}>
      {items.map((note) => (
        <NoteItem key={note.id} note={note} accountName={names.get(note.accountId) ?? ""} />
      ))}
    </ul>
  );

  return (
    <div className="flex flex-col gap-8">
      <HeadingRow help={homeHelp}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Home</h1>
            <p className="text-muted mt-1 text-sm">What needs doing across your accounts.</p>
          </div>
          {me && (
            <button type="button" className={button.cancel} onClick={() => setCustomizing(true)}>
              <Settings2 size={16} aria-hidden />
              Customize Home
            </button>
          )}
        </div>
      </HeadingRow>

      {error && <Alert tone="error">Couldn&apos;t load Home: {error.message}</Alert>}

      {loading && !me ? (
        <Loading label="Loading Home" />
      ) : me && pageScope.missing ? (
        pageScope.bar
      ) : me && accounts.length === 0 ? (
        <div className="border-border flex flex-col items-center gap-3 rounded-xl border border-dashed p-8 text-center">
          <p className="font-medium">No accounts yet</p>
          <p className="text-muted max-w-sm text-sm">
            Add the Pokémon GO accounts you play on the Accounts tab, then write notes on them to
            see what needs doing here.
          </p>
          <Link href="/accounts" className={button.save}>
            Go to Accounts
          </Link>
        </div>
      ) : me ? (
        <>
          {pageScope.bar}

          {sectionShown("WORKING_ON") && (
            <WorkingOnSection
              boards={me.workingOnBoards}
              notes={notes}
              accounts={accounts}
              names={names}
            />
          )}

          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Tabs shown">
            <span className="text-muted text-sm">Notes from</span>
            {NOTE_TABS.map((tab) => {
              const on = shownTabs.includes(tab);
              return (
                <button
                  key={tab}
                  type="button"
                  aria-pressed={on}
                  onClick={() =>
                    setTabsShown(on ? shownTabs.filter((t) => t !== tab) : [...shownTabs, tab])
                  }
                  className={
                    "rounded-full border px-3 py-1 text-sm font-medium transition-colors " +
                    (on
                      ? "border-blue-text bg-celadon-blue/20 text-blue-text hover:bg-highlight"
                      : "border-border text-muted hover:bg-highlight hover:text-foreground")
                  }
                >
                  {NOTE_TAB_INFO[tab].label}
                </button>
              );
            })}
            {tabsChanged && (
              <button
                type="button"
                onClick={() => setTabsShown(null)}
                className="text-blue-text text-sm underline hover:decoration-2"
              >
                Reset
              </button>
            )}
          </div>

          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5" aria-label="Summary">
            {sectionShown("DUE") && (
              <Tile
                label="Overdue"
                count={groups.overdue.length}
                href={`#${HOME_SECTION_INFO.DUE.anchor}`}
                alert
              />
            )}
            {sectionShown("DUE") && (
              <Tile
                label="Due This Week"
                count={groups.dueSoon.length}
                href={`#${HOME_SECTION_INFO.DUE.anchor}`}
              />
            )}
            {sectionShown("HIGH") && (
              <Tile
                label="High Priority"
                count={groups.open.filter((n) => n.priority === "HIGH").length}
                href={`#${HOME_SECTION_INFO.HIGH.anchor}`}
              />
            )}
            <Tile
              label="Open Notes"
              count={groups.open.length}
              href={`${tabHref("/accounts", pathname)}#notes-feed`}
            />
            {sectionShown("ACCOUNTS") && (
              <Tile
                label="Stale Counts"
                count={stale.length}
                href={`#${HOME_SECTION_INFO.ACCOUNTS.anchor}`}
              />
            )}
          </ul>

          {sectionShown("DUE") && (
            <Section id={HOME_SECTION_INFO.DUE.anchor} title={HOME_SECTION_INFO.DUE.label}>
              {groups.overdue.length === 0 && groups.dueSoon.length === 0 ? (
                <Empty>Nothing overdue or due in the next {DUE_SOON_DAYS} days.</Empty>
              ) : (
                <div className="flex flex-col gap-4">
                  {groups.overdue.length > 0 && (
                    <div className="flex flex-col gap-2">
                      <h3 className="text-danger-text text-sm font-semibold">Overdue</h3>
                      {list(groups.overdue, "Overdue notes")}
                    </div>
                  )}
                  {groups.dueSoon.length > 0 && (
                    <div className="flex flex-col gap-2">
                      <h3 className="text-sm font-semibold">Due Soon</h3>
                      {list(groups.dueSoon, "Notes due soon")}
                    </div>
                  )}
                </div>
              )}
            </Section>
          )}

          {sectionShown("HIGH") && (
            <Section id={HOME_SECTION_INFO.HIGH.anchor} title={HOME_SECTION_INFO.HIGH.label}>
              {groups.high.length === 0 ? (
                <Empty>
                  {groups.open.some((n) => n.priority === "HIGH")
                    ? "Every High note is listed above."
                    : "No open High notes."}
                </Empty>
              ) : (
                list(groups.high, "High priority notes")
              )}
            </Section>
          )}

          {sectionShown("TAGS") && (
            <Section
              id={HOME_SECTION_INFO.TAGS.anchor}
              title={HOME_SECTION_INFO.TAGS.label}
              extra={
                hiddenWithNotes > 0 && (
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={showHiddenTags}
                      onChange={(e) => setShowHiddenTags(e.target.checked)}
                      className="accent-celadon-blue size-4"
                    />
                    Show hidden tags ({hiddenWithNotes})
                  </label>
                )
              }
            >
              {shownTagCards.length === 0 ? (
                <Empty>
                  {tagCards.length > 0
                    ? "Your tags with open notes are hidden here."
                    : "No open notes have tags."}
                </Empty>
              ) : (
                <div className="grid gap-4 lg:grid-cols-2">
                  {shownTagCards.map((tag) => {
                    const tagged = groups.byTag.get(tag.id) ?? [];
                    return (
                      <section
                        key={tag.id}
                        aria-label={`${tag.name} notes`}
                        className="border-border flex flex-col gap-2 rounded-xl border p-3"
                      >
                        <h3 className="flex items-center gap-2 text-sm font-semibold">
                          <TagChip tag={tag} className="text-sm" />
                          <span className="text-muted font-normal">{tagged.length} open</span>
                        </h3>
                        {list(tagged, `${tag.name} notes`)}
                      </section>
                    );
                  })}
                </div>
              )}
            </Section>
          )}

          <TrackerSections
            shown={sectionShown}
            accounts={trackerAccounts(pageScope.shown, pageScope.scoped)}
            now={now}
          />

          {sectionShown("ACCOUNTS") && (
            <Section
              id={HOME_SECTION_INFO.ACCOUNTS.anchor}
              title={HOME_SECTION_INFO.ACCOUNTS.label}
            >
              <AccountSummary accounts={pageScope.shown} stale={stale} now={now} />
            </Section>
          )}
        </>
      ) : null}

      {me && (
        <CustomizeHomeDialog
          open={customizing}
          userId={me.id}
          settings={settings}
          tags={tags}
          onClose={() => setCustomizing(false)}
        />
      )}
    </div>
  );
}

const sameSet = <T,>(a: readonly T[], b: readonly T[]) =>
  a.length === b.length && a.every((x) => b.includes(x));

function Tile({
  label,
  count,
  href,
  alert,
}: {
  label: string;
  count: number;
  href: string;
  alert?: boolean;
}) {
  const urgent = alert && count > 0;
  return (
    <li>
      <a
        href={href}
        className={
          "group flex h-full flex-col gap-1 rounded-xl border p-3 transition-colors hover:bg-highlight " +
          (urgent ? "border-red-700 dark:border-red-400" : "border-border bg-surface")
        }
      >
        <span
          className={
            "text-2xl font-bold tabular-nums " +
            (urgent ? "text-danger-text" : count === 0 ? "text-muted" : "")
          }
        >
          {count}
        </span>
        <span className="text-muted group-hover:text-foreground text-sm">{label}</span>
      </a>
    </li>
  );
}

/** Totals of the counts (bulk accounts left out), and accounts whose counts are going stale. */
function AccountSummary({
  accounts,
  stale,
  now,
}: {
  accounts: Account[];
  stale: { account: Account; lastUpdate: number | null }[];
  now: number;
}) {
  const totals = accountTotals(accounts);
  const counted = accounts.filter((a) => !a.bulk).length;
  return (
    <div className="flex flex-col gap-4">
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {SUMMARY_COUNTS.map((key) => (
          <div key={key} className="border-border bg-surface rounded-xl border p-3">
            <dt className="text-muted text-sm">{COUNT_LABELS[key]}</dt>
            <dd className="text-xl font-bold tabular-nums">{number.format(totals[key])}</dd>
          </div>
        ))}
      </dl>
      <p className="text-muted text-sm">
        Totals over {counted} {counted === 1 ? "account" : "accounts"}
        {counted < accounts.length ? " (bulk accounts left out)" : ""}.
      </p>
      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">Stale Counts</h3>
        {stale.length === 0 ? (
          <Empty>Every account&apos;s counts changed in the last {STALE_DAYS} days.</Empty>
        ) : (
          <ul
            className="border-border divide-border divide-y rounded-xl border"
            aria-label="Stale counts"
          >
            {stale.map(({ account, lastUpdate }) => (
              <li
                key={account.id}
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
              >
                <Link
                  href={`/accounts/${account.id}`}
                  className="font-medium underline hover:decoration-2"
                >
                  {account.name}
                </Link>
                <span className="text-muted text-sm">
                  {lastUpdate === null
                    ? "Counts never updated"
                    : `Last updated ${timeAgo(new Date(lastUpdate), new Date(now))}`}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/**
 * Which sections, tabs and tags Home shows by default. Each switch saves straight away, so the only
 * button is Exit.
 */
function CustomizeHomeDialog({
  open,
  userId,
  settings,
  tags,
  onClose,
}: {
  open: boolean;
  userId: string;
  settings: HomeSettings;
  tags: NoteTag[];
  onClose: () => void;
}) {
  const [save] = useMutation(UpdateHomeSettingsMutation);
  const [problem, setProblem] = useState<string | null>(null);

  function change(next: HomeSettings) {
    setProblem(null);
    save({
      variables: next,
      optimisticResponse: {
        updateHomeSettings: {
          __typename: "User",
          id: userId,
          homeSettings: { __typename: "HomeSettings", ...next },
        },
      },
    }).catch((err: Error) => setProblem(`Couldn't save: ${err.message}`));
  }
  const toggle = <K extends keyof HomeSettings>(key: K, value: HomeSettings[K][number]) => {
    const list = settings[key] as string[];
    change({
      ...settings,
      [key]: list.includes(value) ? list.filter((v) => v !== value) : [...list, value],
    });
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Customize Home"
      help={customizeHomeHelp}
      actions={
        <button type="button" className={button.cancel} onClick={onClose}>
          Exit
        </button>
      }
    >
      <div className="flex flex-col gap-5">
        <p className="text-muted text-sm">Changes save as you go.</p>
        {problem && <Alert tone="error">{problem}</Alert>}
        <Group legend="Sections">
          {HOME_SECTIONS.map((s) => (
            <Switch
              key={s}
              checked={!settings.hiddenSections.includes(s)}
              onChange={() => toggle("hiddenSections", s)}
            >
              {HOME_SECTION_INFO[s].label}
            </Switch>
          ))}
        </Group>
        <Group legend="Tabs" hint="Notes from these tabs show on Home.">
          {NOTE_TABS.map((t) => (
            <Switch
              key={t}
              checked={!settings.hiddenTabs.includes(t)}
              onChange={() => toggle("hiddenTabs", t)}
            >
              {NOTE_TAB_INFO[t].label}
            </Switch>
          ))}
        </Group>
        {tags.length > 0 && (
          <Group legend="Tags" hint="These tags get a card under By Tag.">
            {tags.map((tag) => (
              <Switch
                key={tag.id}
                checked={!settings.hiddenTagIds.includes(tag.id)}
                onChange={() => toggle("hiddenTagIds", tag.id)}
              >
                <TagChip tag={tag} />
              </Switch>
            ))}
          </Group>
        )}
      </div>
    </Dialog>
  );
}

function Group({ legend, hint, children }: { legend: string; hint?: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm font-semibold">{legend}</legend>
      {hint && <p className="text-muted text-sm">{hint}</p>}
      <div className="grid gap-2 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

function Switch({
  checked,
  onChange,
  children,
}: {
  checked: boolean;
  onChange: () => void;
  children: ReactNode;
}) {
  return (
    <label className="flex min-w-0 items-center gap-2 text-sm">
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        className="accent-celadon-blue size-4 shrink-0"
      />
      {children}
    </label>
  );
}
