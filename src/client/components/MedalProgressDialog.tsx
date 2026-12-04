"use client";

import { useState, type FormEvent } from "react";
import type { MedalFieldsFragment } from "@/gql/graphql";
import {
  CATEGORY_LABELS,
  MEDAL_TIERS,
  parseProgress,
  progressProblem,
  TIER_INFO,
  tierOf,
  type MedalTier,
} from "@/lib/medals";
import { Dialog } from "./Dialog";
import { NextTierBar, nextTierText } from "./MedalBadges";
import { formatNumber } from "./MedalDialog";
import { TextField } from "./TextField";
import { button, CeladonGradient } from "./ui";

const FORM_ID = "medal-progress-form";

const compact = new Intl.NumberFormat("en", { notation: "compact" });

/** What the progress dialog is open on. */
export type ProgressTarget = {
  account: { id: string; name: string };
  medal: MedalFieldsFragment;
  progress: number;
};

/**
 * One account's progress on one medal: the medal's details, rank buttons (None, Bronze, Silver,
 * Gold, Platinum: each sets the count to its target), the count itself (typing it picks the rank)
 * and the bar to the next tier. Save saves; Exit, Escape and a click outside ask before
 * discarding a change.
 */
export function MedalProgressDialog({
  target,
  onClose,
  onSave,
}: {
  target: ProgressTarget | null;
  onClose: () => void;
  onSave: (progress: number) => void;
}) {
  if (!target) return null;
  return (
    <ProgressEditor
      key={`${target.account.id}:${target.medal.id}`}
      target={target}
      onClose={onClose}
      onSave={onSave}
    />
  );
}

function ProgressEditor({
  target: { account, medal, progress },
  onClose,
  onSave,
}: {
  target: ProgressTarget;
  onClose: () => void;
  onSave: (progress: number) => void;
}) {
  const [text, setText] = useState(formatNumber(progress));
  const [confirming, setConfirming] = useState(false);
  const problem = progressProblem(text);
  const value = parseProgress(text);
  const dirty = value !== progress;
  // The rank the typed count reaches (nothing while it isn't a valid count).
  const selected: MedalTier | "NONE" | null = problem
    ? null
    : (tierOf(medal.targets, value) ?? "NONE");

  const requestClose = () => (dirty ? setConfirming(true) : onClose());

  function submit(event: FormEvent) {
    event.preventDefault();
    if (problem) return;
    if (dirty) onSave(value);
    onClose();
  }

  const rankButton = (rank: MedalTier | "NONE", target: number) => {
    const info = rank === "NONE" ? null : TIER_INFO[rank];
    const label = info?.label ?? "None";
    return (
      <button
        key={rank}
        type="button"
        aria-pressed={selected === rank}
        aria-label={`${label} (${formatNumber(target)})`}
        title={`${label}: ${formatNumber(target)}`}
        onClick={() => setText(formatNumber(target))}
        style={info ? { background: info.background, color: info.text } : undefined}
        className={
          "relative flex min-w-0 flex-col items-center overflow-hidden rounded-lg px-1 pt-2 pb-3 text-xs font-semibold transition-shadow sm:text-sm " +
          (info ? "" : "border-border bg-surface text-foreground border ") +
          (selected === rank
            ? "ring-foreground ring-offset-surface ring-2 ring-offset-2"
            : "hover:opacity-90")
        }
      >
        <span className="max-w-full truncate">{label}</span>
        <span className="text-[11px] font-normal tabular-nums">{compact.format(target)}</span>
        {info && <CeladonGradient className="absolute inset-x-0 bottom-0 h-1" />}
      </button>
    );
  };

  const shownProgress = problem ? progress : value;

  return (
    <Dialog
      open
      onClose={requestClose}
      title={`${medal.name} · ${account.name}`}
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
            {rankButton("NONE", 0)}
            {MEDAL_TIERS.map((tier, i) => rankButton(tier, medal.targets[i]!))}
          </div>
        </div>
        <TextField
          label="Progress"
          inputMode="numeric"
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value)}
          onFocus={(e) => e.target.select()}
          aria-invalid={!!problem}
          help={problem ? <span className="text-danger-text">{problem}</span> : undefined}
        />
        <div className="flex flex-col gap-1.5">
          <NextTierBar targets={medal.targets} progress={shownProgress} large />
          <p className="text-muted text-xs tabular-nums">
            {nextTierText(medal.targets, shownProgress)}
          </p>
        </div>
      </form>

      <Dialog
        open={confirming}
        onClose={() => setConfirming(false)}
        title="Discard Changes?"
        actions={
          <>
            <button type="button" className={button.cancel} onClick={() => setConfirming(false)}>
              Keep Editing
            </button>
            <button type="button" className={button.danger} onClick={onClose}>
              Discard
            </button>
          </>
        }
      >
        <p className="text-muted text-sm">
          Your changes to {account.name}&apos;s {medal.name} won&apos;t be saved.
        </p>
      </Dialog>
    </Dialog>
  );
}
