"use client";

import { useState, type FormEvent, type KeyboardEvent } from "react";
import { PencilIcon } from "@/components/icons";
import { MACROS, STATUS_BAR, formatCalories, formatGrams, goalStatus, type GoalStatus, type Totals } from "@/lib/nutrition";
import { GOAL_MAX, GOAL_MIN } from "@/lib/types";

type Props = {
  totals: Totals | null;
  goal: number | null;
  onSaveGoal: (goal: number) => Promise<string | null>;
};

const STATUS_TEXT: Record<GoalStatus, string> = {
  ok: "text-ok-ink",
  warn: "text-warn-ink",
  over: "text-over",
};

function GoalControl({ goal, onSave }: { goal: number; onSave: Props["onSaveGoal"] }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function start() {
    setValue(String(goal));
    setError(null);
    setEditing(true);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const next = Number(value);
    if (!Number.isInteger(next) || next < GOAL_MIN || next > GOAL_MAX) {
      setError(`Enter a whole number from ${formatCalories(GOAL_MIN)} to ${formatCalories(GOAL_MAX)}.`);
      return;
    }
    setSaving(true);
    const failure = await onSave(next);
    setSaving(false);
    if (failure) setError(failure);
    else setEditing(false);
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape") setEditing(false);
  }

  if (!editing) {
    return (
      <button
        type="button"
        onClick={start}
        className="group flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm text-muted hover:bg-paper hover:text-ink"
      >
        Goal <span className="font-semibold text-ink tabular-nums">{formatCalories(goal)}</span>
        <PencilIcon className="h-3.5 w-3.5 text-faint group-hover:text-ink" />
        <span className="sr-only">Edit daily goal</span>
      </button>
    );
  }

  return (
    <form onSubmit={submit} onKeyDown={onKeyDown} className="flex flex-col gap-1 pl-2">
      <div className="flex items-center gap-2">
        <label htmlFor="goal-input" className="text-sm text-muted">
          Daily goal
        </label>
        <input
          id="goal-input"
          type="number"
          inputMode="numeric"
          min={GOAL_MIN}
          max={GOAL_MAX}
          step={1}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          disabled={saving}
          autoFocus
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "goal-error" : undefined}
          className="w-24 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-right text-sm font-semibold tabular-nums focus:border-basil"
        />
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-basil px-3 py-1.5 text-sm font-semibold text-white hover:bg-basil-dark disabled:opacity-60"
        >
          {saving ? "Saving…" : "Save"}
        </button>
        <button
          type="button"
          onClick={() => setEditing(false)}
          disabled={saving}
          className="rounded-lg px-2 py-1.5 text-sm text-muted hover:bg-paper hover:text-ink"
        >
          Cancel
        </button>
      </div>
      {error && (
        <p id="goal-error" role="alert" className="text-xs text-over">
          {error}
        </p>
      )}
    </form>
  );
}

function CalorieGoal({ totals, goal, onSaveGoal }: Props) {
  if (!totals || goal === null) {
    return (
      <div aria-hidden="true" className="mt-5 animate-pulse">
        <div className="h-12 w-48 rounded-lg bg-line-soft" />
        <div className="mt-4 h-3 rounded-full bg-line-soft" />
      </div>
    );
  }

  const eaten = totals.calories;
  const status = goalStatus(eaten, goal);
  const remaining = goal - eaten;

  return (
    <>
      <p className="mt-4 flex items-baseline gap-2 sm:mt-5">
        <span className="font-display text-5xl leading-none font-bold tracking-tight tabular-nums sm:text-6xl">
          {formatCalories(eaten)}
        </span>
        <span className="text-muted">cal eaten</span>
      </p>

      <div
        role="progressbar"
        aria-label="Calories eaten against your daily goal"
        aria-valuemin={0}
        aria-valuemax={goal}
        aria-valuenow={Math.min(Math.round(eaten), goal)}
        aria-valuetext={`${formatCalories(eaten)} of ${formatCalories(goal)} calories`}
        className="mt-4 h-3 overflow-hidden rounded-full bg-line-soft"
      >
        <div
          className={`h-full rounded-full transition-[width] duration-500 ease-out ${STATUS_BAR[status]}`}
          style={{ width: `${Math.min(eaten / goal, 1) * 100}%` }}
        />
      </div>

      <div className="mt-2 flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="-ml-2">
          <GoalControl goal={goal} onSave={onSaveGoal} />
        </div>
        <p className={`py-1 font-semibold tabular-nums ${STATUS_TEXT[status]}`}>
          {remaining >= 0 ? `${formatCalories(remaining)} cal left` : `${formatCalories(-remaining)} cal over`}
        </p>
      </div>
    </>
  );
}

function MacroBreakdown({ totals }: { totals: Totals | null }) {
  const energy = MACROS.map((macro) => (totals ? totals[macro.key] * macro.caloriesPerGram : 0));
  const energyTotal = energy.reduce((sum, value) => sum + value, 0);

  return (
    <>
      {/* Each macro's share of calories, not grams: fat has more than twice the calories per gram. */}
      <div aria-hidden="true" className="mt-4 flex h-3 gap-0.5 overflow-hidden rounded-full bg-line-soft">
        {energyTotal > 0 &&
          MACROS.map((macro, index) => (
            <div
              key={macro.key}
              className={`${macro.dot} transition-[flex-grow] duration-500 ease-out`}
              style={{ flexGrow: energy[index] }}
            />
          ))}
      </div>
      <p className="mt-2 text-xs text-muted">
        {energyTotal > 0 ? "Share of today’s calories" : "Your protein, carbs and fat split appears as you log food."}
      </p>

      {/* Three columns on phones to keep the summary short; label-style rows from md up. */}
      <dl className="mt-3 grid grid-cols-3 gap-3 md:mt-2 md:block">
        {MACROS.map((macro, index) => (
          <div
            key={macro.key}
            className="flex flex-wrap items-baseline gap-x-2 md:flex-nowrap md:items-center md:gap-3 md:border-b md:border-line-soft md:py-2 md:last:border-b-0"
          >
            <dt className="flex w-full items-center gap-2 text-sm md:w-auto md:flex-1">
              <span className={`h-2.5 w-2.5 rounded-full ${macro.dot}`} aria-hidden="true" />
              {macro.label}
            </dt>
            <dd className="font-semibold tabular-nums">{totals ? formatGrams(totals[macro.key]) : "–"}</dd>
            <dd className="text-sm text-muted tabular-nums md:w-11 md:text-right">
              {energyTotal > 0 ? `${Math.round((energy[index] / energyTotal) * 100)}%` : "–"}
              <span className="sr-only"> of calories</span>
            </dd>
          </div>
        ))}
      </dl>
    </>
  );
}

/** The day at a glance, laid out like a nutrition label: calories first under a heavy rule, then macros. */
export default function DailySummary({ totals, goal, onSaveGoal }: Props) {
  return (
    <section
      aria-labelledby="summary-heading"
      className="grid rounded-2xl border border-line bg-surface md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]"
    >
      <div className="p-4 sm:p-6">
        <h2
          id="summary-heading"
          className="border-b-[6px] border-ink pb-1.5 font-display text-xl font-extrabold tracking-tight sm:text-2xl"
        >
          Calories today
        </h2>
        <CalorieGoal totals={totals} goal={goal} onSaveGoal={onSaveGoal} />
      </div>

      <div className="border-t border-line p-4 sm:p-6 md:border-t-0 md:border-l">
        {/* A lighter rule than Calories, as on a nutrition label: calories lead, macros follow. */}
        <h2 className="border-b-[3px] border-ink pb-1.5 font-display text-lg font-bold tracking-tight sm:text-xl md:mt-1">
          Macros
        </h2>
        <MacroBreakdown totals={totals} />
      </div>
    </section>
  );
}
