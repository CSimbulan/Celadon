"use client";

import { useId, useState } from "react";
import { hexToHsl, hslToHex, normalizeHex, type Hsl } from "@/lib/color";

const HUE_TRACK =
  "linear-gradient(to right, #ff0000, #ffff00, #00ff00, #00ffff, #0000ff, #ff00ff, #ff0000)";

/**
 * Three bars for a color: Hue (around the rainbow), Shade (grey to vivid) and Lightness (black,
 * through the color, to white), plus a Hex box for typing or pasting one. Starts from `value`
 * (remount with a `key` to start again); every change goes to `onChange` as #rrggbb.
 */
export function ColorPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (hex: string) => void;
}) {
  const id = useId();
  // Kept as HSL, so the hue isn't lost while the shade is at grey (or lightness at black/white).
  const [hsl, setHsl] = useState<Hsl>(() => hexToHsl(normalizeHex(value) ?? "#3b82f6"));
  const [hexText, setHexText] = useState(() => normalizeHex(value) ?? "#3b82f6");
  const [hexBad, setHexBad] = useState(false);

  const pick = (next: Hsl) => {
    setHsl(next);
    const hex = hslToHex(next);
    setHexText(hex);
    setHexBad(false);
    onChange(hex);
  };

  const { h, s, l } = hsl;
  const bars: {
    key: keyof Hsl;
    label: string;
    max: number;
    track: string;
    text: (v: number) => string;
  }[] = [
    { key: "h", label: "Hue", max: 360, track: HUE_TRACK, text: (v) => `${v}°` },
    {
      key: "s",
      label: "Shade",
      max: 100,
      track: `linear-gradient(to right, ${hslToHex({ h, s: 0, l })}, ${hslToHex({ h, s: 100, l })})`,
      text: (v) => `${v}%`,
    },
    {
      key: "l",
      label: "Lightness",
      max: 100,
      track: `linear-gradient(to right, #000000, ${hslToHex({ h, s, l: 50 })}, #ffffff)`,
      text: (v) => `${v}%`,
    },
  ];

  return (
    <div className="flex flex-col gap-3">
      {bars.map((bar) => (
        <div key={bar.key} className="flex flex-col gap-1">
          <div className="flex justify-between text-sm">
            <label htmlFor={`${id}-${bar.key}`} className="font-medium">
              {bar.label}
            </label>
            <span className="text-muted tabular-nums">{bar.text(hsl[bar.key])}</span>
          </div>
          <input
            id={`${id}-${bar.key}`}
            type="range"
            min={0}
            max={bar.max}
            value={hsl[bar.key]}
            aria-valuetext={bar.text(hsl[bar.key])}
            onChange={(e) => pick({ ...hsl, [bar.key]: Number(e.target.value) })}
            style={{ background: bar.track }}
            className="color-bar w-full"
          />
        </div>
      ))}
      <div className="flex items-end gap-3">
        <div className="flex flex-col gap-1">
          <label htmlFor={`${id}-hex`} className="text-sm font-medium">
            Hex
          </label>
          <input
            id={`${id}-hex`}
            value={hexText}
            maxLength={7}
            spellCheck={false}
            aria-invalid={hexBad}
            aria-describedby={hexBad ? `${id}-hex-help` : undefined}
            onChange={(e) => {
              setHexText(e.target.value);
              const hex = normalizeHex(e.target.value);
              setHexBad(!hex);
              if (hex) {
                setHsl(hexToHsl(hex));
                onChange(hex);
              }
            }}
            className="border-border bg-field focus:border-brand-text focus:ring-brand/30 w-28 rounded-lg border px-3 py-2 font-mono text-base outline-none focus:ring-2 sm:text-sm"
          />
        </div>
        <span
          aria-hidden
          style={{ background: normalizeHex(hexText) ?? hslToHex(hsl) }}
          className="border-border mb-0.5 size-9 shrink-0 rounded-lg border"
        />
      </div>
      {hexBad && (
        <p id={`${id}-hex-help`} className="text-danger-text text-xs">
          Use six hex digits, like #3b82f6.
        </p>
      )}
    </div>
  );
}
