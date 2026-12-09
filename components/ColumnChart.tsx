"use client";

import { useState } from "react";

export type Column = {
  key: string;
  /** Axis label under the column; null leaves the slot unlabelled (dense months). */
  tick: string | null;
  /** Tooltip heading and the start of the accessible name, e.g. "Tue 3 Nov". */
  title: string;
  /** null means nothing logged: the slot stays empty and isn't focusable. */
  value: number | null;
  /** The goal for this slot; drawn as a step of the goal line. */
  goal: number | null;
  barClass: string;
  /** Tooltip rows, value first. The first row is the headline. */
  rows: { value: string; label: string }[];
};

type Props = {
  label: string;
  columns: Column[];
  formatTick: (value: number) => string;
  /** Makes logged columns buttons (click, Enter or Space), e.g. to open that day's food. */
  onSelect?: (key: string) => void;
  /** Said after each column's values when onSelect is set, e.g. "show foods". */
  selectHint?: string;
};

/** A rounded axis maximum with 2 to 4 even steps, so ticks land on clean numbers. */
function niceScale(max: number): { top: number; step: number } {
  if (max <= 0) return { top: 1, step: 1 };
  const magnitude = 10 ** Math.floor(Math.log10(max / 3));
  for (const factor of [1, 2, 2.5, 5, 10]) {
    const step = factor * magnitude;
    if (step * 4 >= max) return { top: Math.ceil(max / step) * step, step };
  }
  return { top: max, step: max / 4 };
}

/**
 * Columns from a shared baseline with a stepped goal line. Hover or focus a column
 * for its values; empty slots keep the time axis honest about days with no log.
 */
export default function ColumnChart({ label, columns, formatTick, onSelect, selectHint }: Props) {
  const [active, setActive] = useState<number | null>(null);

  const peak = Math.max(0, ...columns.map((column) => Math.max(column.value ?? 0, column.goal ?? 0)));
  const { top, step } = niceScale(peak * 1.06);
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, index) => index * step);
  const percent = (value: number) => `${Math.min(value / top, 1) * 100}%`;
  const activeColumn = active === null ? null : columns[active];

  return (
    <div role="group" aria-label={label} className="flex gap-2" onPointerLeave={() => setActive(null)}>
      {/* Y axis */}
      <div aria-hidden="true" className="relative h-52 w-11 shrink-0 text-right text-xs text-faint tabular-nums sm:h-60">
        {ticks.map((tick) => (
          <span key={tick} className="absolute right-0 translate-y-1/2" style={{ bottom: percent(tick) }}>
            {formatTick(tick)}
          </span>
        ))}
      </div>

      <div className="min-w-0 flex-1">
        <div className="relative h-52 sm:h-60">
          {/* Gridlines: hairline, solid, recessive. */}
          {ticks.map((tick) => (
            <div
              key={tick}
              aria-hidden="true"
              className={`absolute inset-x-0 h-px ${tick === 0 ? "bg-line" : "bg-line-soft"}`}
              style={{ bottom: percent(tick) }}
            />
          ))}

          <div className="absolute inset-0 flex">
            {columns.map((column, index) => {
              const logged = column.value !== null;
              const selectable = logged && onSelect !== undefined;
              const name = logged
                ? `${column.title}: ${column.rows.map((row) => `${row.value} ${row.label}`).join(", ")}${
                    selectable && selectHint ? `. ${selectHint}` : ""
                  }`
                : `${column.title}: nothing logged`;
              return (
                <div
                  key={column.key}
                  role={selectable ? "button" : "img"}
                  aria-label={name}
                  tabIndex={logged ? 0 : -1}
                  onPointerEnter={() => setActive(logged ? index : null)}
                  onFocus={() => setActive(index)}
                  onBlur={() => setActive(null)}
                  onClick={selectable ? () => onSelect(column.key) : undefined}
                  onKeyDown={
                    selectable
                      ? (event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            onSelect(column.key);
                          }
                        }
                      : undefined
                  }
                  className={`relative flex h-full min-w-0 flex-1 items-end justify-center rounded-md outline-offset-0 ${
                    active === index ? "bg-paper" : ""
                  } ${selectable ? "cursor-pointer" : ""}`}
                >
                  {column.goal !== null && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 z-10 h-0.5 bg-ink"
                      style={{ bottom: percent(column.goal) }}
                    />
                  )}
                  {logged && (
                    <div
                      aria-hidden="true"
                      className={`animate-grow-up w-[62%] max-w-6 rounded-t-[4px] transition-[height,filter] duration-500 ease-out ${column.barClass} ${
                        active === index ? "brightness-110" : ""
                      }`}
                      // Columns rise one after another; keyed by date, so a new period plays it again.
                      style={{
                        height: percent(column.value!),
                        minHeight: column.value! > 0 ? 2 : 0,
                        animationDelay: `${Math.min(index * 25, 400)}ms`,
                      }}
                    />
                  )}
                </div>
              );
            })}
          </div>

          {activeColumn && active !== null && (
            <div
              key={active}
              role="presentation"
              className="animate-expand pointer-events-none absolute z-20 w-max max-w-48 rounded-lg border border-line bg-surface px-3 py-2 text-sm shadow-lg"
              style={{
                bottom: `calc(${percent(Math.max(activeColumn.value ?? 0, activeColumn.goal ?? 0))} + 10px)`,
                // Keep the tooltip inside the chart at both ends.
                ...(active < columns.length / 2
                  ? { left: `${(active / columns.length) * 100}%` }
                  : { right: `${((columns.length - active - 1) / columns.length) * 100}%` }),
              }}
            >
              <p className="text-xs text-muted">{activeColumn.title}</p>
              {activeColumn.rows.map((row, rowIndex) => (
                <p key={row.label} className="tabular-nums">
                  <span className={rowIndex === 0 ? "font-semibold text-ink" : "font-medium text-ink"}>{row.value}</span>{" "}
                  <span className="text-muted">{row.label}</span>
                </p>
              ))}
            </div>
          )}
        </div>

        {/* X axis */}
        <div aria-hidden="true" className="mt-1.5 flex text-xs text-muted">
          {columns.map((column) => (
            <span key={column.key} className="min-w-0 flex-1 overflow-visible text-center whitespace-nowrap">
              {column.tick ?? ""}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
