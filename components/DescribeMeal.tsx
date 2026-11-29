"use client";

import type { FormEvent } from "react";
import AiReview from "@/components/AiReview";
import ErrorNotice from "@/components/ErrorNotice";
import Spinner from "@/components/Spinner";
import { useAiLookup } from "@/components/useAiLookup";
import { estimateFromText } from "@/lib/ai-client";
import type { NutritionItem } from "@/lib/types";

const MAX_LENGTH = 500;

type Props = {
  text: string;
  onTextChange: (text: string) => void;
  mealLabel: string;
  onAddItems: (items: NutritionItem[]) => Promise<boolean>;
};

export default function DescribeMeal({ text, onTextChange, mealLabel, onAddItems }: Props) {
  const lookup = useAiLookup();

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!text.trim() || lookup.loading) return;
    lookup.run((signal) => estimateFromText(text.trim(), signal));
  }

  async function add(items: NutritionItem[]) {
    const saved = await onAddItems(items);
    if (saved) {
      onTextChange("");
      lookup.reset();
    }
    return saved;
  }

  return (
    <div className="p-4 sm:p-5">
      <form onSubmit={submit}>
        <label htmlFor="meal-description" className="font-medium">
          What did you eat?
        </label>
        <p id="meal-description-hint" className="mt-0.5 text-sm text-muted">
          Include amounts if you know them. Gemini estimates each food.
        </p>
        <textarea
          id="meal-description"
          aria-describedby="meal-description-hint"
          value={text}
          onChange={(event) => onTextChange(event.target.value)}
          onKeyDown={(event) => {
            // Ctrl or Cmd + Enter submits, as in most chat and note apps.
            if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) submit(event);
          }}
          maxLength={MAX_LENGTH}
          rows={3}
          disabled={lookup.loading}
          placeholder="e.g. two scrambled eggs on toast and a flat white"
          className="mt-3 w-full resize-y rounded-xl border border-line bg-paper/60 px-3 py-2.5 placeholder:text-faint focus:border-basil focus:bg-surface disabled:opacity-60"
        />
        <div className="mt-2 flex items-center justify-between gap-3">
          <span className={`text-xs tabular-nums ${text.length >= MAX_LENGTH ? "text-over" : "text-faint"}`}>
            {text.length}/{MAX_LENGTH}
          </span>
          <button
            type="submit"
            disabled={!text.trim() || lookup.loading}
            className="rounded-lg bg-basil px-4 py-2 text-sm font-semibold text-white hover:bg-basil-dark disabled:opacity-50"
          >
            Estimate nutrition
          </button>
        </div>
      </form>

      {lookup.loading && <Spinner label="Estimating your meal…" onCancel={lookup.cancel} />}

      {lookup.error && <ErrorNotice message={lookup.error} />}

      {lookup.estimate && (
        <AiReview
          key={lookup.resultKey}
          estimate={lookup.estimate}
          mealLabel={mealLabel}
          emptyMessage="No food found in that description. Try naming the foods, like “2 eggs and toast”."
          onAdd={add}
          onDiscard={lookup.reset}
        />
      )}
    </div>
  );
}
