"use client";

import { useQuery } from "@apollo/client/react";
import Link from "next/link";
import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import { TIER_INFO } from "@/lib/medals";
import { displayName } from "@/lib/pokemon";
import { bossGroups, bossKey, bossName, compareRaided, RAID_KIND_LABELS } from "@/lib/raids";
import type { RaidKind } from "@/lib/raids";
import { PokemonRaidKindsQuery, RisingStarAccountQuery } from "../operations";
import { Loading } from "./Loading";
import { CostumePicker } from "./OwnedPokemonDetails";
import { PokemonPicker, type PickedPokemon } from "./PokemonPicker";
import {
  RAID_CARD_ITEM,
  RAID_CARDS,
  RaidCard,
  type CurrentBoss,
  type RaidBoss,
  type useSetRaided,
} from "./RaidBosses";
import { Alert, button } from "./ui";
import { UndoBar, useUndoAfterRemove } from "./UndoBar";

const NONE: never[] = [];

/**
 * One account's Rising Star page: the bosses in raids now as cards, then everything it has ever
 * raided (current or not), with a search to add older ones. The Medals tab's own Rising Star
 * number is shown beside the count; nothing here changes it.
 */
export function RisingStarAccount({
  account,
  current,
  credit,
  raidsProblem,
  setRaided,
}: {
  account: { id: string; name: string };
  /** The bosses in raids now, once loaded. */
  current: readonly CurrentBoss[] | undefined;
  /** Where they come from and when they were fetched. */
  credit: ReactNode;
  /** What to show in their place if they couldn't be loaded. */
  raidsProblem: ReactNode;
  setRaided: ReturnType<typeof useSetRaided>;
}) {
  const { data, error } = useQuery(RisingStarAccountQuery, { variables: { id: account.id } });
  const [removed, setRemoved] = useState<RaidBoss | null>(null);
  const removal = useUndoAfterRemove();

  const saved = data?.account.raidedBosses;
  const raided = useMemo(() => [...(saved ?? NONE)].sort(compareRaided), [saved]);
  const keys = useMemo(() => new Set(raided.map((b) => b.key)), [raided]);
  const groups = useMemo(() => bossGroups(current ?? NONE), [current]);
  const medal = data?.account.medalProgress.find((m) => m.medalKey === "RISING_STAR");

  if (error && !data) {
    return (
      <Alert tone="error">
        Couldn&apos;t load {account.name}&apos;s raid bosses: {error.message}
      </Alert>
    );
  }
  if (!data) return <Loading label="Loading the raid bosses" />;

  function remove(boss: RaidBoss) {
    setRemoved(boss);
    removal.removing(
      setRaided(account, boss, false).then((done) => {
        if (!done) setRemoved(null);
        return done;
      }),
    );
  }

  function undo() {
    if (!removed) return;
    const boss = removed;
    setRemoved(null);
    removal.afterRemoved(() => void setRaided(account, boss, true));
  }

  return (
    <>
      <dl className="border-border bg-surface flex w-fit flex-wrap gap-x-8 gap-y-3 rounded-xl border px-4 py-3 text-sm">
        <div>
          <dt className="text-muted">Checked Here</dt>
          <dd className="text-lg font-semibold tabular-nums">{raided.length}</dd>
        </div>
        <div>
          <dt className="text-muted">Rising Star Medal</dt>
          <dd className="text-lg font-semibold tabular-nums">
            {medal?.progress != null ? (
              medal.progress.toLocaleString("en")
            ) : medal?.tier ? (
              TIER_INFO[medal.tier].label
            ) : (
              <Link
                href={`/medals/${account.id}`}
                className="text-sm font-normal underline underline-offset-2"
              >
                Not entered
              </Link>
            )}
          </dd>
        </div>
      </dl>

      <section aria-labelledby="current-bosses" className="flex flex-col gap-3">
        <SectionHeading id="current-bosses" title="Current Raid Bosses">
          {current && (
            <>
              {current.filter((c) => keys.has(c.boss.key)).length} of {current.length} raided
            </>
          )}
        </SectionHeading>
        {raidsProblem ||
          (current ? (
            <div className="flex flex-wrap gap-x-8 gap-y-5">
              {groups.map((group) => (
                <div key={group.label} className="flex w-full flex-col gap-2 sm:w-auto">
                  <h3 className="text-sm font-semibold">{group.label}</h3>
                  <ul className={RAID_CARDS}>
                    {group.bosses.map(({ boss }) => (
                      <li key={boss.key} className={RAID_CARD_ITEM}>
                        <RaidCard
                          boss={boss}
                          checked={keys.has(boss.key)}
                          onChange={(on) => void setRaided(account, boss, on)}
                        />
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ) : (
            <Loading label="Loading the raid bosses" />
          ))}
        {credit}
      </section>

      <section aria-labelledby="all-raided" className="flex flex-col gap-3">
        <SectionHeading id="all-raided" title="All Raided Pokémon">
          {raided.length} raided
        </SectionHeading>
        <AddRaided raided={keys} onAdd={(boss) => setRaided(account, boss, true)} />
        {raided.length === 0 ? (
          <p className="text-muted border-border rounded-xl border border-dashed p-6 text-center text-sm">
            Nothing checked yet. Check a current boss above, or add one from an older raid.
          </p>
        ) : (
          <ul className={RAID_CARDS}>
            {raided.map((boss) => (
              <li key={boss.key} className={RAID_CARD_ITEM}>
                <RaidCard boss={boss} checked onChange={() => remove(boss)} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <UndoBar open={!!removed} resetKey={removed} onUndo={undo} onExpire={() => setRemoved(null)}>
        {removed && (
          <>
            Took {removed.name} off {account.name}&apos;s list.
          </>
        )}
      </UndoBar>
    </>
  );
}

function SectionHeading({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
      <h2 id={id} className="text-lg font-semibold">
        {title}
      </h2>
      <span className="text-muted text-sm tabular-nums">{children}</span>
    </div>
  );
}

/** Adds a boss from an older raid: any Pokémon, then its costume and kind (Shadow, Mega…). */
function AddRaided({
  raided,
  onAdd,
}: {
  raided: ReadonlySet<string>;
  onAdd: (boss: { key: string; name: string }) => Promise<boolean>;
}) {
  const [pokemon, setPokemon] = useState<PickedPokemon | null>(null);
  const [kind, setKind] = useState<RaidKind>("NORMAL");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ tone: "error" | "done"; text: string } | null>(null);
  const { data } = useQuery(PokemonRaidKindsQuery, {
    variables: { id: pokemon?.id ?? "" },
    skip: !pokemon,
  });
  const kinds: readonly RaidKind[] = (pokemon && data?.pokemon?.raidKinds) || NONE;

  function pick(next: PickedPokemon | null) {
    setPokemon(next);
    setKind("NORMAL");
    setMessage(null);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!pokemon) {
      setMessage({ tone: "error", text: "Search for a Pokémon and pick it first." });
      return;
    }
    const boss = {
      key: bossKey({ id: pokemon.id, kind }),
      name: bossName(kind, displayName(pokemon)),
    };
    if (raided.has(boss.key)) {
      setMessage({ tone: "error", text: `${boss.name} is already on the list.` });
      return;
    }
    setMessage(null);
    setSaving(true);
    const added = await onAdd(boss);
    setSaving(false);
    if (!added) return;
    pick(null);
    setMessage({ tone: "done", text: `Added ${boss.name}.` });
  }

  return (
    <form
      onSubmit={submit}
      className="border-border bg-surface flex max-w-2xl flex-col gap-3 rounded-xl border p-4"
    >
      <PokemonPicker label="Add Pokémon" value={pokemon} onChange={pick} />
      {pokemon && (
        <div className="flex flex-wrap items-end gap-3">
          <CostumePicker pokemon={pokemon} onChange={pick} />
          {kinds.length > 1 && (
            <div className="flex flex-wrap gap-2" role="group" aria-label="Kind">
              {kinds.map((k) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={kind === k}
                  onClick={() => {
                    setKind(k);
                    setMessage(null);
                  }}
                  className={
                    "rounded-full border px-3 py-1.5 text-sm font-medium transition-colors " +
                    (kind === k
                      ? "border-blue-text/40 bg-celadon-blue text-on-blue"
                      : "border-border text-foreground hover:bg-highlight")
                  }
                >
                  {RAID_KIND_LABELS[k]}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className={button.save} disabled={saving}>
          Add
        </button>
        {message && (
          <p
            role={message.tone === "error" ? "alert" : "status"}
            className={`text-sm ${message.tone === "error" ? "text-danger-text" : "text-muted"}`}
          >
            {message.text}
          </p>
        )}
      </div>
    </form>
  );
}
