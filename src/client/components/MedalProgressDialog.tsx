"use client";

import { useState, type FormEvent } from "react";
import type { MedalFieldsFragment } from "@/gql/graphql";
import {
  CATEGORY_LABELS,
  isLegacyMedal,
  LEGACY_LEVELS,
  MEDAL_TIERS,
  parseProgress,
  progressProblem,
  TIER_INFO,
  tierOf,
  type MedalEntry,
  type MedalTier,
} from "@/lib/medals";
import { describeUpdated } from "@/lib/updated";
import { medalProgressHelp } from "../help/medals";
import { Dialog } from "./Dialog";
import { NextTierBar, nextTierText } from "./MedalBadges";
import { formatNumber } from "./MedalDialog";
import { LevelButton, RankButton } from "./MedalRankButtons";
import { TextField } from "./TextField";
import { button } from "./ui";

const FORM_ID = "medal-progress-form";

/** What the progress dialog is open on. */
export type ProgressTarget = {
  account: { id: string; name: string };
  medal: MedalFieldsFragment;
  entry: MedalEntry;
  /** When this entry was last saved (null when there's none). */
  updatedAt?: string | null;
};

/** An entry as saved: a count above 0 wins over a tier; 0 or blank with no tier is nothing. */
const normalize = ({ progress, tier }: MedalEntry): MedalEntry =>
  progress ? { progress, tier: null } : { progress: null, tier };

/**
 * One account's progress on one medal: the medal's details, rank buttons (None, Bronze, Silver,
 * Gold, Platinum), the count, and the bar to the next tier. Picking a rank saves just the rank
 * (the count is left empty); typing a count picks the rank it reaches. Save saves, even an
 * unchanged entry (it marks it checked: "Updated just now"); Exit, Escape and a click outside ask
 * before discarding a change.
 */
export function MedalProgressDialog({
  target,
  pictures = true,
  onClose,
  onSave,
}: {
  target: ProgressTarget | null;
  /** Show each rank's medal picture on its button (Show Rank As: Image). */
  pictures?: boolean;
  onClose: () => void;
  onSave: (entry: MedalEntry) => void;
}) {
  if (!target) return null;
  if (isLegacyMedal(target.medal.id)) {
    return (
      <LegacyEditor
        key={target.account.id}
        target={target}
        pictures={pictures}
        onClose={onClose}
        onSave={onSave}
      />
    );
  }
  return (
    <ProgressEditor
      key={`${target.account.id}:${target.medal.id}`}
      target={target}
      pictures={pictures}
      onClose={onClose}
      onSave={onSave}
    />
  );
}

function ProgressEditor({
  target: { account, medal, entry, updatedAt },
  pictures,
  onClose,
  onSave,
}: {
  target: ProgressTarget;
  pictures: boolean;
  onClose: () => void;
  onSave: (entry: MedalEntry) => void;
}) {
  const saved = normalize(entry);
  const [text, setText] = useState(saved.progress != null ? formatNumber(saved.progress) : "");
  /** The rank picked with a button, used while the count is empty. */
  const [picked, setPicked] = useState<MedalTier | null>(saved.tier);
  const [confirming, setConfirming] = useState(false);
  const problem = progressProblem(text);
  const hasCount = text.trim() !== "" && !problem;
  const value = parseProgress(text);
  const next = normalize(
    text.trim() === "" ? { progress: null, tier: picked } : { progress: value, tier: null },
  );
  const dirty = next.progress !== saved.progress || next.tier !== saved.tier;
  // The rank shown as chosen: the one the typed count reaches, else the one picked (nothing while
  // the count isn't valid).
  const selected: MedalTier | "NONE" | null = problem
    ? null
    : ((hasCount ? tierOf(medal.targets, value) : picked) ?? "NONE");

  const requestClose = () => (dirty ? setConfirming(true) : onClose());

  function submit(event: FormEvent) {
    event.preventDefault();
    if (problem) return;
    // Saved even when unchanged: saving says "still right", so it counts as an update.
    onSave(next);
    onClose();
  }

  const rankButton = (rank: MedalTier | "NONE") => (
    <RankButton
      key={rank}
      medal={medal}
      rank={rank}
      selected={selected === rank}
      pictures={pictures}
      onPick={() => {
        setText("");
        setPicked(rank === "NONE" ? null : rank);
      }}
    />
  );

  return (
    <Dialog
      open
      onClose={requestClose}
      title={`${medal.name} · ${account.name}`}
      help={medalProgressHelp}
      actions={
        <>
          <button type="button" className={button.cancel} onClick={requestClose}>
            Exit
          </button>
          <button type="submit" form={FORM_ID} className={button.save}>
            Save
          </button>
        </>
      }
    >
      <form id={FORM_ID} onSubmit={submit} noValidate className="flex flex-col gap-4">
        <div className="text-sm">
          <p>{medal.description}</p>
          <p className="text-muted mt-1 text-xs">
            {CATEGORY_LABELS[medal.category]} ·{" "}
            <span className="tabular-nums">{medal.targets.map(formatNumber).join(" · ")}</span>
          </p>
          {updatedAt && <p className="text-muted mt-1 text-xs">{describeUpdated(updatedAt)}</p>}
        </div>
        <div className="flex flex-col gap-2">
          <p id="medal-rank-label" className="text-sm font-medium">
            Rank
          </p>
          <div
            role="group"
            aria-labelledby="medal-rank-label"
            className="grid grid-cols-5 gap-1.5 sm:gap-2"
          >
            {rankButton("NONE")}
            {MEDAL_TIERS.map(rankButton)}
          </div>
        </div>
        <TextField
          label="Progress"
          inputMode="numeric"
          autoFocus
          value={text}
          placeholder="No count"
          onChange={(e) => {
            setText(e.target.value);
            setPicked(null);
          }}
          onFocus={(e) => e.target.select()}
          aria-invalid={!!problem}
          help={problem ? <span className="text-danger-text">{problem}</span> : undefined}
        />
        {hasCount ? (
          <div className="flex flex-col gap-1.5">
            <NextTierBar targets={medal.targets} progress={value} size="large" />
            <p className="text-muted text-xs tabular-nums">{nextTierText(medal.targets, value)}</p>
          </div>
        ) : (
          !problem && (
            <p className="text-muted text-xs">
              {picked
                ? `No count: only ${TIER_INFO[picked].label} is saved.`
                : "Type a count, or pick a rank without one."}
            </p>
          )
        )}
      </form>

      <DiscardChanges
        open={confirming}
        what={`${account.name}'s ${medal.name}`}
        onKeep={() => setConfirming(false)}
        onDiscard={onClose}
      />
    </Dialog>
  );
}

/** "Discard Changes?", over a dialog closed with something changed. */
function DiscardChanges({
  open,
  what,
  onKeep,
  onDiscard,
}: {
  open: boolean;
  what: string;
  onKeep: () => void;
  onDiscard: () => void;
}) {
  return (
    <Dialog
      open={open}
      onClose={onKeep}
      title="Discard Changes?"
      actions={
        <>
          <button type="button" className={button.cancel} onClick={onKeep}>
            Keep Editing
          </button>
          <button type="button" className={button.danger} onClick={onDiscard}>
            Discard
          </button>
        </>
      }
    >
      <p className="text-muted text-sm">Your changes to {what} won&apos;t be saved.</p>
    </Dialog>
  );
}

/**
 * Legacy 50 for one account: Don't Have, or the level on its medal (41 to 50), each a button with
 * its picture. Save and Exit as for other medals.
 */
function LegacyEditor({
  target: { account, medal, entry, updatedAt },
  pictures,
  onClose,
  onSave,
}: {
  target: ProgressTarget;
  pictures: boolean;
  onClose: () => void;
  onSave: (entry: MedalEntry) => void;
}) {
  const saved = entry.progress ?? null;
  const [level, setLevel] = useState<number | null>(saved);
  const [confirming, setConfirming] = useState(false);
  const dirty = level !== saved;
  const requestClose = () => (dirty ? setConfirming(true) : onClose());

  function submit(event: FormEvent) {
    event.preventDefault();
    onSave({ progress: level, tier: null });
    onClose();
  }

  const choice = (value: number | null) => (
    <LevelButton
      key={value ?? "none"}
      level={value}
      selected={level === value}
      pictures={pictures}
      onPick={() => setLevel(value)}
    />
  );

  return (
    <Dialog
      open
      onClose={requestClose}
      title={`${medal.name} · ${account.name}`}
      help={medalProgressHelp}
      actions={
        <>
          <button type="button" className={button.cancel} onClick={requestClose}>
            Exit
          </button>
          <button type="submit" form={FORM_ID} className={button.save}>
            Save
          </button>
        </>
      }
    >
      <form id={FORM_ID} onSubmit={submit} noValidate className="flex flex-col gap-4">
        <div className="text-sm">
          <p>{medal.description}</p>
          <p className="text-muted mt-1 text-xs">
            {CATEGORY_LABELS[medal.category]} · One rank: Platinum
          </p>
          {updatedAt && <p className="text-muted mt-1 text-xs">{describeUpdated(updatedAt)}</p>}
        </div>
        <div className="flex flex-col gap-2">
          <p id="legacy-level-label" className="text-sm font-medium">
            Level
          </p>
          <div
            role="group"
            aria-labelledby="legacy-level-label"
            className="grid grid-cols-4 gap-1.5 sm:grid-cols-6 sm:gap-2"
          >
            {choice(null)}
            {LEGACY_LEVELS.map((l) => choice(l))}
          </div>
        </div>
      </form>
      <DiscardChanges
        open={confirming}
        what={`${account.name}'s ${medal.name}`}
        onKeep={() => setConfirming(false)}
        onDiscard={onClose}
      />
    </Dialog>
  );
}
