"use client";

import { useState } from "react";
import AnimatedNumber from "@/components/AnimatedNumber";
import { MACROS, formatCalories, formatGrams, type Macro } from "@/lib/nutrition";

const STROKE: Record<Macro, string> = { protein: "stroke-protein", carbs: "stroke-carbs", fat: "stroke-fat" };
const STAGGER = ["", "stagger-2", "stagger-4"];
/** A 2 px surface gap between segments, so neighbouring colours never touch. */
const GAP = 2;

export type MacroShare = { grams: number; calories: number; percent: number };

type Props = {
  macros: Record<Macro, MacroShare>;
  /** The big number in the middle, e.g. the calorie target or average. */
  centerValue: number;
  centerLabel: string;
  /** Screen-reader caption for the table. */
  caption: string;
  /** Header for the grams column, e.g. "Grams", "Per day" or "Eaten". */
  gramsHeader?: string;
  /**
   * Compact: a smaller ring and no kcal column, for narrow spots like the
   * Today summary. Side by side once its container is 18rem wide (22rem
   * otherwise), stacked below that.
   */
  compact?: boolean;
};

/**
 * Each macro's share of calories as a ring, drawn in segment by segment and
 * reshaping smoothly when the numbers change (adding food). The table beside
 * it carries every number as text, so the ring itself is hidden from screen
 * readers. Hovering a segment or table row highlights it and shows its numbers
 * in the centre.
 */
export default function MacroDonut({
  macros,
  centerValue,
  centerLabel,
  caption,
  gramsHeader = "Grams",
  compact = false,
}: Props) {
  const [active, setActive] = useState<Macro | null>(null);
  const size = compact ? 120 : 168;
  const width = compact ? 16 : 20;
  const radius = (size - width) / 2;
  const circumference = 2 * Math.PI * radius;

  const total = MACROS.reduce((sum, macro) => sum + macros[macro.key].calories, 0);
  const lengths = MACROS.map((macro) => (total > 0 ? (macros[macro.key].calories / total) * circumference : 0));
  const segments = MACROS.map((macro, index) => ({
    macro,
    index,
    start: lengths.slice(0, index).reduce((sum, length) => sum + length, 0),
    length: lengths[index],
  })).filter((segment) => segment.length > 0);

  const shown = active ? MACROS.find((macro) => macro.key === active)! : null;
  const bigText = compact ? "text-xl" : "text-2xl";

  return (
    <div className="@container mt-4">
      <div className={`flex flex-col items-center gap-5 ${compact ? "@[18rem]:flex-row" : "@[22rem]:flex-row"}`}>
        <div className="relative shrink-0" style={{ width: size, height: size }}>
          <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} aria-hidden="true" className="-rotate-90">
            <circle cx={size / 2} cy={size / 2} r={radius} fill="none" strokeWidth={width} className="stroke-line-soft" />
            {segments.map(({ macro, index, start, length }) => (
              <circle
                key={macro.key}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                strokeWidth={active === macro.key ? width + 4 : width}
                strokeDasharray={`${Math.max(length - GAP, 0.5)} ${circumference}`}
                strokeDashoffset={-start}
                // Draws in on first show; afterwards dasharray and offset transition, so the ring reshapes.
                className={`${STROKE[macro.key]} animate-draw ${STAGGER[index]} cursor-pointer transition-[stroke-dasharray,stroke-dashoffset,stroke-width,opacity] duration-500 ease-out ${
                  active && active !== macro.key ? "opacity-40" : ""
                }`}
                onMouseEnter={() => setActive(macro.key)}
                onMouseLeave={() => setActive(null)}
              />
            ))}
          </svg>
          {/* Both labels stay mounted and cross-fade, so the total doesn't count up again after every hover. */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 grid place-items-center text-center">
            <span
              className={`col-start-1 row-start-1 flex flex-col items-center transition-opacity duration-150 ${shown ? "opacity-0" : ""}`}
            >
              <span className={`font-display ${bigText} leading-none font-bold`}>
                <AnimatedNumber value={centerValue} format={formatCalories} />
              </span>
              <span className="mt-1 text-xs text-muted">{centerLabel}</span>
            </span>
            {shown && (
              <span key={shown.key} className="animate-expand col-start-1 row-start-1 flex flex-col items-center">
                <span className={`font-display ${bigText} leading-none font-bold`}>{formatGrams(macros[shown.key].grams)}</span>
                <span className="mt-1 text-xs text-muted">
                  {shown.label} · {macros[shown.key].percent}%
                </span>
              </span>
            )}
          </div>
        </div>

        <table className="w-full text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="text-left text-xs text-muted">
              <th scope="col" className="pb-1.5 font-medium">
                Macro
              </th>
              <th scope="col" className="pb-1.5 text-right font-medium">
                {gramsHeader}
              </th>
              {!compact && (
                <th scope="col" className="pb-1.5 text-right font-medium">
                  kcal
                </th>
              )}
              <th scope="col" className="pb-1.5 text-right font-medium">
                Share
              </th>
            </tr>
          </thead>
          <tbody>
            {MACROS.map((macro) => {
              const share = macros[macro.key];
              return (
                <tr
                  key={macro.key}
                  onMouseEnter={() => setActive(macro.key)}
                  onMouseLeave={() => setActive(null)}
                  className={`border-t border-line-soft transition-colors ${active === macro.key ? "bg-paper" : ""}`}
                >
                  <th scope="row" className="py-2 pr-2 text-left font-normal">
                    <span className="flex items-center gap-2">
                      <span
                        className={`h-2.5 w-2.5 shrink-0 rounded-full transition-transform ${macro.dot} ${
                          active === macro.key ? "scale-150" : ""
                        }`}
                        aria-hidden="true"
                      />
                      {macro.label}
                    </span>
                  </th>
                  <td className="py-2 text-right font-semibold tabular-nums">
                    <AnimatedNumber value={share.grams} format={formatGrams} />
                  </td>
                  {!compact && <td className="py-2 text-right text-muted tabular-nums">{formatCalories(share.calories)}</td>}
                  <td className="py-2 text-right text-muted tabular-nums">{total > 0 ? `${share.percent}%` : "–"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
