import type { BattleRating } from "@/lib/battle";

/** Each rank's letter color, like the rank colors on battle cards (D is the plain text color). */
const RATING_TEXT: Record<BattleRating, string> = {
  S: "text-rank-gold",
  A: "text-rank-purple",
  B: "text-rank-blue",
  C: "text-rank-orange",
  D: "text-foreground",
};

/** A party's rank as its letter in the rank's color, bold with a black outline (rank-text). */
export function RatingLetter({
  rating,
  className = "",
}: {
  rating: BattleRating;
  className?: string;
}) {
  return <span className={`rank-text ${RATING_TEXT[rating]} ${className}`}>{rating}</span>;
}
