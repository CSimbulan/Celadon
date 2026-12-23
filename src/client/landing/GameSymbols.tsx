// Pokémon GO's Lucky and Traded symbols, redrawn as vectors from the owner's screenshots of the game
// (December 2026), since there's no uploaded picture of either. White on the game's own disc colors.
// Decorative: the card's title says what they stand for.

const LUCKY_DOTS = [
  [40.1, 50.9, 7.7],
  [54.9, 59.3, 5.3],
  [38.3, 67, 4.5],
  [59.8, 42.3, 4.1],
  [24.4, 42.7, 3.7],
  [47.9, 39.1, 2.8],
  [76.5, 61.7, 2.4],
] as const;

/** A four-pointed star `r` from its centre to each point; `k` is how full its sides are (0 to 1). */
const star = (x: number, y: number, r: number, k: number) => {
  const c = r * k;
  return (
    `M${x} ${y - r}Q${x + c} ${y - c} ${x + r} ${y}Q${x + c} ${y + c} ${x} ${y + r}` +
    `Q${x - c} ${y + c} ${x - r} ${y}Q${x - c} ${y - c} ${x} ${y - r}Z`
  );
};

/** The Lucky filter's symbol: dots and sparkles on a pale gold disc. */
export function LuckySymbol({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 100 100" className={className}>
      <circle cx="50" cy="50" r="50" fill="#eac89b" />
      <g fill="#fff">
        {LUCKY_DOTS.map(([x, y, r]) => (
          <circle key={`${x}`} cx={x} cy={y} r={r} />
        ))}
        <path
          d={star(70, 52.8, 6.6, 0.26) + star(33.7, 33.7, 4.2, 0.24) + star(26.1, 60.9, 4.4, 0.2)}
        />
      </g>
    </svg>
  );
}

/** Half of the Traded symbol: a Poké Ball, and the arrow that leads to it. */
function TradeHalf() {
  return (
    <>
      <path d="M570 256a172 172 0 0 1 344 0H811a70 70 0 0 0-138 0ZM570 274a172 172 0 0 0 344 0H811a70 70 0 0 1-138 0Z" />
      <circle cx="742" cy="265" r="54" />
      <path d="M160 320Q208 148 383 103L370 30 515 115 428 250 408 198Q296 211 260 320Z" />
      <path d="M450 43 550 105 490 204 484 180 522 113 458 72Z" />
    </>
  );
}

/** The trade screen's symbol: two Poké Balls swapping places, on the Traded filter's teal disc. */
export function TradeSymbol({ className }: { className?: string }) {
  return (
    // The symbol's own centre is (477, 426).
    <svg aria-hidden viewBox="-203 -254 1360 1360" className={className}>
      <circle cx="477" cy="426" r="680" fill="#96d1ca" />
      <g fill="#fff">
        <TradeHalf />
        <g transform="rotate(180 477 426)">
          <TradeHalf />
        </g>
      </g>
    </svg>
  );
}
