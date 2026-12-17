"use client";

// The Wishlist's boxes, shared by the Wishlist and an account's Lucky page (/lucky/<account id>).

import { useMutation } from "@apollo/client/react";
import { ArrowLeftRight, Check, Minus } from "lucide-react";
import { nextState, slotsOf, trimSlots, WISH_LABELS, type WishState } from "@/lib/wishlist";
import { SetWishlistSlotMutation } from "../operations";
import { columnName, type WishlistColumn } from "../wishlist-columns";

/** What the boxes need of an account. */
export type WishAccount = {
  id: string;
  name: string;
  wishlist: readonly { columnId: string; slots: readonly WishState[] }[];
};

/** An account's boxes for a column (marks for deleted columns are ignored). */
export const slotsFor = (account: WishAccount, column: WishlistColumn) =>
  slotsOf(account.wishlist.find((m) => m.columnId === column.id)?.slots, column.count);

/** Each state looks different by its icon and its outline, not just its color. */
const BOX_CLASS: Record<WishState, string> = {
  NEED: "border-2 border-foreground/60 bg-surface hover:bg-highlight",
  HAS: "border-2 border-brand bg-brand text-on-brand hover:border-brand-hover hover:bg-brand-hover",
  REPLACE: "border-2 border-gold bg-gold text-on-gold hover:brightness-110",
  SKIP: "border-2 border-dashed border-border text-muted hover:bg-highlight",
};

function BoxIcon({ state }: { state: WishState }) {
  if (state === "HAS") return <Check size={16} strokeWidth={3} aria-hidden />;
  if (state === "REPLACE") return <ArrowLeftRight size={15} strokeWidth={2.5} aria-hidden />;
  if (state === "SKIP") return <Minus size={16} aria-hidden />;
  return null;
}

/** A box's look without the button (the legend). */
export function BoxSample({ state }: { state: WishState }) {
  return (
    <span className={`grid size-6 shrink-0 place-items-center rounded-md ${BOX_CLASS[state]}`}>
      <BoxIcon state={state} />
    </span>
  );
}

/** One box: a click moves it on (Needs → Has → Replace → Not Needed → Needs). */
export function WishBox({
  state,
  label,
  small = false,
  onClick,
}: {
  state: WishState;
  label: string;
  /** 28px instead of 32px (three fit across a Lucky page tile). */
  small?: boolean;
  onClick: () => void;
}) {
  const text = `${label}: ${WISH_LABELS[state]}`;
  return (
    <button
      type="button"
      aria-label={text}
      title={text}
      onClick={onClick}
      className={`grid shrink-0 place-items-center rounded-md transition-colors ${small ? "size-7" : "size-8"} ${BOX_CLASS[state]}`}
    >
      <BoxIcon state={state} />
    </button>
  );
}

/** "2 needed · 1 to replace" (empty parts left out). */
export function neededText(slots: readonly WishState[]): string {
  const need = slots.filter((s) => s === "NEED").length;
  const replace = slots.filter((s) => s === "REPLACE").length;
  return (
    [need > 0 && `${need} needed`, replace > 0 && `${replace} to replace`]
      .filter(Boolean)
      .join(" · ") || "Done"
  );
}

/**
 * The boxes of an account's column, each saving its next state when clicked (shown at once; a
 * failure goes to `onProblem`).
 */
export function useWishBoxes(onProblem: (message: string | null) => void) {
  const [setSlot] = useMutation(SetWishlistSlotMutation);

  function click(account: WishAccount, column: WishlistColumn, index: number) {
    const slots = slotsFor(account, column);
    slots[index] = nextState(slots[index]!);
    const saved = trimSlots(slots);
    const others = account.wishlist
      .filter((m) => m.columnId !== column.id)
      .map((m) => ({
        __typename: "WishlistMark" as const,
        columnId: m.columnId,
        slots: [...m.slots],
      }));
    const wishlist = saved.length
      ? [...others, { __typename: "WishlistMark" as const, columnId: column.id, slots: saved }]
      : others;
    onProblem(null);
    setSlot({
      variables: { accountId: account.id, columnId: column.id, index, state: slots[index]! },
      optimisticResponse: {
        setWishlistSlot: { __typename: "GoAccount", id: account.id, wishlist },
      },
    }).catch((err: Error) =>
      onProblem(`Couldn't save ${account.name}'s ${columnName(column)}: ${err.message}`),
    );
  }

  return (account: WishAccount, column: WishlistColumn, { small = false } = {}) => {
    const slots = slotsFor(account, column);
    const name = columnName(column);
    return slots.map((state, i) => (
      <WishBox
        key={i}
        state={state}
        label={
          slots.length > 1
            ? `${name} ${i + 1} of ${slots.length} for ${account.name}`
            : `${name} for ${account.name}`
        }
        small={small}
        onClick={() => click(account, column, i)}
      />
    ));
  };
}
