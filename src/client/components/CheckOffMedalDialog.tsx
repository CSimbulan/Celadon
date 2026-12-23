"use client";

import { useMutation } from "@apollo/client/react";
import { useState } from "react";
import type { MedalFieldsFragment } from "@/gql/graphql";
import { checkOffEntry, raisesMedal } from "@/lib/check-off";
import {
  entryTier,
  isLegacyMedal,
  LEGACY_LEVELS,
  MEDAL_TIERS,
  TIER_INFO,
  type MedalEntry,
  type MedalTier,
} from "@/lib/medals";
import type { Team } from "@/lib/teams";
import { checkOffMedalHelp } from "../help/medals";
import { CheckOffMedalMutation, RestoreMedalProgressMutation } from "../operations";
import { CheckOffDialog, type CheckedOff } from "./CheckOffDialog";
import { formatNumber } from "./MedalDialog";
import { LevelButton, RankButton } from "./MedalRankButtons";

/** "Gold · 4,210", "Silver", "Level 44"; "Already …" when the check-off leaves it alone. */
function statusText(medal: MedalFieldsFragment, entry: MedalEntry, done: boolean): string {
  if (isLegacyMedal(medal.id)) {
    if (!entry.progress) return "Don't Have";
    return done ? `Already level ${entry.progress}` : `Level ${entry.progress}`;
  }
  const tier = entryTier(medal.targets, entry);
  const rank = tier ? TIER_INFO[tier].label : "None";
  const count = entry.progress != null ? ` · ${formatNumber(entry.progress)}` : "";
  return `${done ? "Already " : ""}${rank}${count}`;
}

/**
 * Raises the accounts the page shows to one rank on a medal (Platinum unless another is picked;
 * Legacy 50 asks for the level on it). Accounts already there or higher are shown as they are and
 * left alone.
 */
export function CheckOffMedalDialog<
  A extends { id: string; name: string; team: Team; bulk?: boolean | null },
>({
  medal,
  accounts,
  entryOf,
  pictures,
  onEdit,
  onCheckedOff,
  onClose,
}: {
  medal: MedalFieldsFragment;
  accounts: readonly A[];
  entryOf: (account: A, medal: MedalFieldsFragment) => MedalEntry;
  /** Show each rank's medal picture on its button (Show Rank As: Image). */
  pictures: boolean;
  /** Opens the medal's own editor (its targets); not for Legacy 50, which has none. */
  onEdit: () => void;
  onCheckedOff: (done: CheckedOff) => void;
  onClose: () => void;
}) {
  const legacy = isLegacyMedal(medal.id);
  const [tier, setTier] = useState<MedalTier>("PLATINUM");
  const [level, setLevel] = useState<number | null>(null);
  const [checkOff] = useMutation(CheckOffMedalMutation);
  const [restore] = useMutation(RestoreMedalProgressMutation);
  const picked = legacy ? { level } : { tier };
  const to = checkOffEntry(medal.id, picked);

  async function confirm(accountIds: string[]) {
    const { data } = await checkOff({ variables: { accountIds, medalKey: medal.id, ...picked } });
    const previous = data!.checkOffMedal.previous.map((p) => ({
      accountId: p.accountId,
      progress: p.progress,
      tier: p.tier,
      updatedAt: p.updatedAt,
      medalsUpdatedAt: p.medalsUpdatedAt,
    }));
    onCheckedOff({
      name: medal.name,
      count: previous.length,
      undo: () => restore({ variables: { medalKey: medal.id, previous } }),
    });
  }

  return (
    <CheckOffDialog
      page="medals"
      name={medal.name}
      accounts={accounts}
      statusOf={(account) => {
        const entry = entryOf(account, medal);
        const done = !!to && !raisesMedal(medal.targets, entry, to);
        return { done, text: statusText(medal, entry, done) };
      }}
      ready={!!to}
      help={checkOffMedalHelp}
      onConfirm={confirm}
      onClose={onClose}
    >
      <p className="text-sm">
        {medal.description && `${medal.description}. `}
        {!legacy && (
          <button
            type="button"
            className="text-blue-text font-medium underline hover:decoration-2"
            onClick={onEdit}
          >
            Edit Medal
          </button>
        )}
      </p>
      <div className="flex flex-col gap-2">
        <p id="check-off-rank-label" className="text-sm font-medium">
          {legacy ? "Level" : "Rank"}
        </p>
        {legacy ? (
          <div
            role="group"
            aria-labelledby="check-off-rank-label"
            className="grid grid-cols-5 gap-1.5 sm:gap-2"
          >
            {LEGACY_LEVELS.map((l) => (
              <LevelButton
                key={l}
                level={l}
                selected={level === l}
                pictures={pictures}
                onPick={() => setLevel(l)}
              />
            ))}
          </div>
        ) : (
          <div
            role="group"
            aria-labelledby="check-off-rank-label"
            className="grid grid-cols-4 gap-1.5 sm:gap-2"
          >
            {MEDAL_TIERS.map((t) => (
              <RankButton
                key={t}
                medal={medal}
                rank={t}
                selected={tier === t}
                pictures={pictures}
                onPick={() => setTier(t)}
              />
            ))}
          </div>
        )}
        <p className="text-muted text-xs">
          {legacy
            ? `${level ? "" : "Pick a level first. "}Accounts at that level or higher aren't changed.`
            : "Only the rank is saved, so a lower count is cleared. Accounts at that rank or higher aren't changed."}
        </p>
      </div>
    </CheckOffDialog>
  );
}
