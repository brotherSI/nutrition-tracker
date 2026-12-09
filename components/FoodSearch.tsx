"use client";

import { useEffect, useRef, useState } from "react";
import { CheckIcon, PlusIcon, SearchIcon } from "@/components/icons";
import MacroLine from "@/components/MacroLine";
import { FOODS } from "@/lib/foods";
import { formatCalories } from "@/lib/nutrition";
import type { Food } from "@/lib/types";

type Props = {
  mealLabel: string;
  onAdd: (foodId: string) => Promise<boolean>;
  onDescribe: (query: string) => void;
};

const ADDED_MS = 1500;

function FoodRow({ food, mealLabel, onAdd }: { food: Food; mealLabel: string; onAdd: Props["onAdd"] }) {
  const [state, setState] = useState<"idle" | "adding" | "added">("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  async function add() {
    setState("adding");
    const saved = await onAdd(food.id);
    setState(saved ? "added" : "idle");
    if (saved) {
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setState("idle"), ADDED_MS);
    }
  }

  return (
    <li className="flex items-center gap-3 px-4 py-3 sm:px-5">
      <div className="min-w-0 flex-1">
        <p className="font-medium">{food.name}</p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm text-muted">
          <span>{food.servingSize}</span>
          <MacroLine values={food} />
        </p>
      </div>
      <p className="shrink-0 text-right font-semibold tabular-nums">
        {formatCalories(food.calories)} <span className="text-sm font-normal text-muted">cal</span>
      </p>
      <button
        type="button"
        onClick={add}
        disabled={state === "adding"}
        aria-label={`Add ${food.name} to ${mealLabel}`}
        className={`group flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors disabled:opacity-60 ${
          state === "added"
            ? "border-basil bg-basil text-white"
            : "border-basil/40 text-basil-ink hover:border-basil hover:bg-basil hover:text-white"
        }`}
      >
        {state === "added" ? (
          <CheckIcon className="animate-pop h-4 w-4" strokeWidth={2.5} />
        ) : (
          <PlusIcon className="h-4 w-4 transition-transform group-hover:rotate-90" strokeWidth={2.5} />
        )}
      </button>
    </li>
  );
}

export default function FoodSearch({ mealLabel, onAdd, onDescribe }: Props) {
  const [query, setQuery] = useState("");

  const search = query.trim().toLowerCase();
  const matches = FOODS.filter((food) => food.name.toLowerCase().includes(search));

  return (
    <div>
      <div className="px-4 pt-4 pb-3 sm:px-5">
        <label htmlFor="food-search" className="sr-only">
          Search foods
        </label>
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-faint" />
          <input
            id="food-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search chicken, rice, eggs…"
            autoComplete="off"
            className="w-full rounded-xl border border-line bg-paper/60 py-2.5 pr-3 pl-9 placeholder:text-faint focus:border-basil focus:bg-surface"
          />
        </div>
      </div>

      {matches.length === 0 ? (
        <div className="px-4 pt-6 pb-8 text-center sm:px-5">
          <p className="font-medium">No foods match &ldquo;{query.trim()}&rdquo;</p>
          <p className="mt-1 text-sm text-muted">The quick list has 24 common foods. Gemini can estimate anything else.</p>
          <button
            type="button"
            onClick={() => onDescribe(query.trim())}
            className="mt-4 rounded-lg bg-basil px-4 py-2 text-sm font-semibold text-white hover:bg-basil-dark"
          >
            Describe &ldquo;{query.trim()}&rdquo; instead
          </button>
        </div>
      ) : (
        <ul className="max-h-[26rem] divide-y divide-line-soft overflow-y-auto border-t border-line-soft">
          {matches.map((food) => (
            <FoodRow key={food.id} food={food} mealLabel={mealLabel} onAdd={onAdd} />
          ))}
        </ul>
      )}
    </div>
  );
}
