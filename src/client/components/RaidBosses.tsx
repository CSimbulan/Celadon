"use client";

// Raid bosses on the Rising Star Tracker's two views (the table and one account's page): their
// pictures, checkboxes and cards, loading them, saving a check, and where they come from.

import type { ApolloCache } from "@apollo/client";
import { useApolloClient, useMutation, useQuery } from "@apollo/client/react";
import { Check } from "lucide-react";
import { useEffect, useState } from "react";
import type { RaidBossesQuery as RaidBossesData, RaidBossFieldsFragment } from "@/gql/graphql";
import { gameImage, STATUS_ICONS } from "@/lib/game-images";
import { describeUpdated } from "@/lib/updated";
import { RaidBossesQuery, SetRaidedForAccountsMutation, SetRaidedMutation } from "../operations";
import { PokemonAvatar } from "./PokemonBadges";

export type RaidBoss = RaidBossFieldsFragment;
export type CurrentBoss = RaidBossesData["raidBosses"]["bosses"][number];

/** How often, and for how long, to ask for the newer list the server is fetching. */
const CHECK_EVERY_MS = 5_000;
const CHECK_FOR_MS = 120_000;

/**
 * The bosses in raids now. When the server only has an older list, that one shows straight away
 * and `checking` is true until the newer one has replaced it (the API behind it can take a minute
 * to wake up) or there's no sign of one.
 */
export function useRaidBosses() {
  const client = useApolloClient();
  const { data, loading, error } = useQuery(RaidBossesQuery);
  const refreshing = data?.raidBosses.refreshing ?? false;
  const [gaveUp, setGaveUp] = useState(false);
  useEffect(() => {
    if (!refreshing) return;
    const giveUpAt = Date.now() + CHECK_FOR_MS;
    const timer = setInterval(() => {
      if (Date.now() < giveUpAt) {
        // The answer reaches this page through the cache; a failed try leaves the list alone.
        client.query({ query: RaidBossesQuery, fetchPolicy: "network-only" }).catch(() => {});
      } else {
        clearInterval(timer);
        setGaveUp(true);
      }
    }, CHECK_EVERY_MS);
    return () => clearInterval(timer);
  }, [client, refreshing]);
  return { list: data?.raidBosses, loading, error, checking: refreshing && !gaveUp };
}

/** A boss's picture, with the purple flame on a Shadow one (its picture is the plain one). */
export function RaidPicture({ boss, size }: { boss: RaidBoss; size: number }) {
  return (
    <span className="relative flex shrink-0">
      <PokemonAvatar
        pokemon={{ dex: boss.dex, name: boss.name, imageUrl: boss.imageUrl, shinyImageUrl: null }}
        size={size}
      />
      {boss.kind === "SHADOW" && (
        // eslint-disable-next-line @next/next/no-img-element -- Cloudinary sizes it
        <img
          src={gameImage(STATUS_ICONS.shadow, { width: 18 })}
          alt=""
          width={18}
          height={18}
          className="absolute -bottom-1 -left-1"
          style={{ width: 18, height: 18 }}
        />
      )}
    </span>
  );
}

const CHECK_BOX = {
  on: "border-2 border-brand bg-brand text-on-brand",
  off: "border-2 border-foreground/60 bg-surface",
};

/** One account's checkbox for one boss, in the table. */
export function RaidCheck({
  checked,
  label,
  onChange,
}: {
  checked: boolean;
  label: string;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      title={label}
      onClick={() => onChange(!checked)}
      className={`grid size-8 shrink-0 place-items-center rounded-md transition-colors ${checked ? `${CHECK_BOX.on} hover:border-brand-hover hover:bg-brand-hover` : `${CHECK_BOX.off} hover:bg-highlight`}`}
    >
      {checked && <Check size={16} strokeWidth={3} aria-hidden />}
    </button>
  );
}

/** A boss as a small card with its check mark at the top right; clicking anywhere on it toggles. */
export function RaidCard({
  boss,
  checked,
  onChange,
}: {
  boss: RaidBoss;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={boss.name}
      onClick={() => onChange(!checked)}
      className={
        "relative flex h-full w-full flex-col items-center gap-1.5 rounded-xl border-2 px-1.5 pt-3 pb-2 text-center text-xs leading-tight transition-colors " +
        (checked
          ? "border-brand bg-highlight font-semibold"
          : "border-border bg-surface hover:bg-highlight")
      }
    >
      <span
        aria-hidden
        className={`absolute top-1.5 right-1.5 grid size-5 place-items-center rounded-md ${checked ? CHECK_BOX.on : CHECK_BOX.off}`}
      >
        {checked && <Check size={12} strokeWidth={3.5} />}
      </span>
      <RaidPicture boss={boss} size={48} />
      <span className="flex flex-1 items-center text-balance">{boss.name}</span>
    </button>
  );
}

/** Cards side by side, as many as fit. */
export const RAID_CARDS =
  "grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-2 sm:flex sm:flex-wrap";
export const RAID_CARD_ITEM = "sm:w-28";

/**
 * Adds a saved boss to an account's list on the page, or takes it off. It joins or leaves whatever
 * list the account has at that moment, rather than the list the server sent back: checking several
 * quickly then can't undo each other when the answers arrive in another order.
 */
function putRaided(cache: ApolloCache, accountId: string, bossKey: string, raided: boolean) {
  cache.modify<{ raidedBosses: { __ref: string }[] }>({
    id: cache.identify({ __typename: "GoAccount", id: accountId }),
    fields: {
      raidedBosses(list = [], { readField, toReference }) {
        const has = list.some((b) => readField("key", b) === bossKey);
        if (!raided) return has ? list.filter((b) => readField("key", b) !== bossKey) : list;
        const ref = toReference({ __typename: "RaidBoss", key: bossKey });
        return has || !ref ? list : [...list, ref];
      },
    },
  });
}

/**
 * Checks or unchecks a boss for an account (see putRaided). Resolves false if it failed (after
 * telling `onProblem`). A boss given with only its key and name (one being added by hand)
 * shows once it's saved; the rest show straight away.
 */
export function useSetRaided(onProblem: (message: string | null) => void) {
  const [setRaided] = useMutation(SetRaidedMutation);
  return (
    account: { id: string; name: string },
    boss: Pick<RaidBoss, "key" | "name"> & Partial<RaidBoss>,
    raided: boolean,
  ): Promise<boolean> => {
    onProblem(null);
    const known =
      boss.kind !== undefined && boss.dex !== undefined && boss.imageUrl !== undefined
        ? (boss as RaidBoss)
        : null;
    return setRaided({
      variables: { accountId: account.id, key: boss.key, raided },
      ...(known && {
        optimisticResponse: {
          setRaided: {
            __typename: "SetRaidedPayload" as const,
            account: { __typename: "GoAccount" as const, id: account.id },
            boss: { ...known, __typename: "RaidBoss" as const },
          },
        },
      }),
      update(cache, { data }) {
        const saved = data?.setRaided.boss;
        if (!saved) return;
        putRaided(cache, account.id, saved.key, raided);
      },
    }).then(
      () => true,
      (err: Error) => {
        onProblem(`Couldn't save ${boss.name} for ${account.name}: ${err.message}`);
        return false;
      },
    );
  };
}

/**
 * The same for many accounts at once. Resolves with the ids of the accounts it changed (the rest
 * already had it, or didn't when unchecking); rejects if it failed, with nothing saved.
 */
export function useSetRaidedForAccounts() {
  const [setRaided] = useMutation(SetRaidedForAccountsMutation);
  return async (accountIds: string[], boss: RaidBoss, raided: boolean): Promise<string[]> => {
    const { data } = await setRaided({
      variables: { accountIds, key: boss.key, raided },
      update(cache, { data }) {
        const saved = data?.setRaidedForAccounts.boss;
        // All of them, not just the changed ones: they all have it (or don't) now.
        if (saved) for (const id of accountIds) putRaided(cache, id, saved.key, raided);
      },
    });
    return data!.setRaidedForAccounts.accounts.map((a) => a.id);
  };
}

const LINK = "text-foreground underline underline-offset-2";

/** Where the bosses come from and when they were fetched. */
export function RaidCredit({
  fetchedAt,
  checking,
}: {
  fetchedAt: string | undefined;
  /** Whether a newer list is on its way. */
  checking: boolean;
}) {
  return (
    <p className="text-muted text-xs">
      Raid bosses from{" "}
      <a href="https://leekduck.com" target="_blank" rel="noreferrer" className={LINK}>
        LeekDuck.com
      </a>
      .{fetchedAt && ` ${describeUpdated(fetchedAt)}.`}
      {checking && " Checking for newer ones, which can take a minute."}
    </p>
  );
}
