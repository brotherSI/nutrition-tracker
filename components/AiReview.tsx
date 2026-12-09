"use client";

import { useState } from "react";
import ErrorNotice from "@/components/ErrorNotice";
import { CheckIcon } from "@/components/icons";
import AnimatedNumber from "@/components/AnimatedNumber";
import MacroLine from "@/components/MacroLine";
import { formatCalories } from "@/lib/nutrition";
import type { NutritionEstimate, NutritionItem } from "@/lib/types";

type Props = {
  estimate: NutritionEstimate;
  mealLabel: string;
  emptyMessage: string;
  onAdd: (items: NutritionItem[]) => Promise<boolean>;
  onDiscard: () => void;
};

export default function AiReview({ estimate, mealLabel, emptyMessage, onAdd, onDiscard }: Props) {
  const [selected, setSelected] = useState(() => estimate.items.map(() => true));
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);

  const chosen = estimate.items.filter((_, index) => selected[index]);
  const chosenCalories = chosen.reduce((sum, item) => sum + item.calories, 0);

  if (estimate.items.length === 0) {
    return (
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warn/40 bg-warn/10 px-4 py-3 text-sm text-warn-ink">
        <p>{emptyMessage}</p>
        <button type="button" onClick={onDiscard} className="font-semibold underline underline-offset-2">
          Dismiss
        </button>
      </div>
    );
  }

  async function addChosen() {
    setSaving(true);
    setSaveFailed(false);
    const saved = await onAdd(chosen);
    // On success the parent removes this review, so only a failure needs local state.
    if (!saved) {
      setSaving(false);
      setSaveFailed(true);
    }
  }

  return (
    <div className="animate-fade-up mt-5 overflow-hidden rounded-xl border border-line">
      <div className="border-b border-line bg-paper/60 px-4 py-3">
        <p className="font-medium">
          Found {estimate.items.length} {estimate.items.length === 1 ? "food" : "foods"}
        </p>
        <p className="text-sm text-muted">Untick anything you didn&rsquo;t eat. Values are AI estimates.</p>
      </div>

      <ul className="divide-y divide-line-soft">
        {estimate.items.map((item, index) => (
          <li key={index} className="animate-fade-up" style={{ animationDelay: `${Math.min(index * 50, 400)}ms` }}>
            <label
              className={`flex cursor-pointer items-start gap-3 px-4 py-3 transition-colors hover:bg-paper/40 ${
                selected[index] ? "" : "text-faint"
              }`}
            >
              <input
                type="checkbox"
                checked={selected[index]}
                disabled={saving}
                onChange={() => setSelected((current) => current.map((value, i) => (i === index ? !value : value)))}
                className="peer sr-only"
              />
              <span
                aria-hidden="true"
                className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-basil ${
                  selected[index] ? "border-basil bg-basil text-white" : "border-line bg-surface"
                }`}
              >
                {selected[index] && <CheckIcon className="animate-pop h-3.5 w-3.5" strokeWidth={3} />}
              </span>
              <span className="min-w-0 flex-1">
                <span className={`block font-medium break-words ${selected[index] ? "" : "line-through"}`}>{item.name}</span>
                <span className="mt-0.5 flex flex-wrap gap-x-3 text-sm text-muted">
                  {item.servingSize && <span>{item.servingSize}</span>}
                  <MacroLine values={item} />
                </span>
              </span>
              <span className="shrink-0 font-semibold tabular-nums">
                {formatCalories(item.calories)} <span className="text-sm font-normal text-muted">cal</span>
              </span>
            </label>
          </li>
        ))}
      </ul>

      {saveFailed && <ErrorNotice className="mx-4 mb-3" message="Couldn’t save those foods to your log. Please try again." />}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-paper/60 px-4 py-3">
        <p className="text-sm text-muted">
          Selected <span className="font-semibold text-ink tabular-nums"><AnimatedNumber value={chosenCalories} format={formatCalories} duration={300} /> cal</span>
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onDiscard}
            disabled={saving}
            className="rounded-lg px-3 py-2 text-sm font-medium text-muted hover:bg-line-soft hover:text-ink disabled:opacity-50"
          >
            Discard
          </button>
          <button
            type="button"
            onClick={addChosen}
            disabled={saving || chosen.length === 0}
            className="rounded-lg bg-basil px-4 py-2 text-sm font-semibold text-white hover:bg-basil-dark disabled:opacity-50"
          >
            {saving ? "Adding…" : `Add ${chosen.length} to ${mealLabel}`}
          </button>
        </div>
      </div>
    </div>
  );
}
