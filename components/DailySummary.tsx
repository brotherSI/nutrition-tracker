"use client";

import { useState, type FormEvent, type KeyboardEvent } from "react";
import AnimatedNumber from "@/components/AnimatedNumber";
import MacroDonut, { type MacroShare } from "@/components/MacroDonut";
import { PencilIcon } from "@/components/icons";
import { MACROS, STATUS_BAR, formatCalories, formatGrams, goalStatus, type GoalStatus, type Macro, type Totals } from "@/lib/nutrition";
import { GOAL_LIMITS, type GoalKind, type Goals } from "@/lib/types";

type SaveGoal = (kind: GoalKind, goal: number) => Promise<string | null>;

type Props = {
  totals: Totals | null;
  goals: Goals | null;
  onSaveGoal: SaveGoal;
};

const STATUS_TEXT: Record<GoalStatus, string> = {
  ok: "text-ok-ink",
  warn: "text-warn-ink",
  over: "text-over",
};

/** How each goal is shown in its inline editor. */
const GOAL_DISPLAY: Record<GoalKind, { format: (value: number) => string; name: string }> = {
  calories: { format: formatCalories, name: "daily calorie goal" },
  protein: { format: formatGrams, name: "daily protein goal" },
};

function GoalControl({ kind, goal, onSave }: { kind: GoalKind; goal: number; onSave: SaveGoal }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { min, max } = GOAL_LIMITS[kind];
  const { format, name } = GOAL_DISPLAY[kind];
  const inputId = `${kind}-goal-input`;
  const errorId = `${kind}-goal-error`;

  function start() {
    setValue(String(goal));
    setError(null);
    setEditing(true);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const next = Number(value);
    if (!Number.isInteger(next) || next < min || next > max) {
      setError(`Enter a whole number from ${format(min)} to ${format(max)}.`);
      return;
    }
    setSaving(true);
    const failure = await onSave(kind, next);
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
        Goal <span className="font-semibold text-ink tabular-nums">{format(goal)}</span>
        <PencilIcon className="h-3.5 w-3.5 text-faint group-hover:text-ink" />
        <span className="sr-only">Edit {name}</span>
      </button>
    );
  }

  return (
    <form onSubmit={submit} onKeyDown={onKeyDown} className="animate-expand flex flex-col gap-1 pl-2">
      <div className="flex items-center gap-2">
        <label htmlFor={inputId} className="text-sm text-muted">
          Daily goal
        </label>
        <input
          id={inputId}
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          step={1}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          disabled={saving}
          autoFocus
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className="w-24 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-right text-sm font-semibold tabular-nums focus:border-basil"
        />
        {kind === "protein" && <span className="-ml-1 text-sm text-muted">g</span>}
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
        <p id={errorId} role="alert" className="animate-expand text-xs text-over">
          {error}
        </p>
      )}
    </form>
  );
}

function CalorieGoal({ totals, goal, onSaveGoal }: { totals: Totals | null; goal: number | null; onSaveGoal: SaveGoal }) {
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
          <AnimatedNumber value={eaten} format={formatCalories} />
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
          className={`animate-grow-right h-full rounded-full transition-[width,background-color] duration-500 ease-out ${STATUS_BAR[status]}`}
          style={{ width: `${Math.min(eaten / goal, 1) * 100}%` }}
        />
      </div>

      <div className="mt-2 flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="-ml-2">
          <GoalControl kind="calories" goal={goal} onSave={onSaveGoal} />
        </div>
        <p className={`py-1 font-semibold tabular-nums ${STATUS_TEXT[status]}`}>
          <AnimatedNumber value={Math.abs(remaining)} format={formatCalories} /> {remaining >= 0 ? "cal left" : "cal over"}
        </p>
      </div>
    </>
  );
}

/**
 * Protein is a target to reach, not a limit, so its bar never turns amber or red:
 * it fills in the protein colour, and passing the goal reads as success.
 */
function ProteinGoal({ totals, goal, onSaveGoal }: { totals: Totals | null; goal: number | null; onSaveGoal: SaveGoal }) {
  if (!totals || goal === null) {
    return (
      <div aria-hidden="true" className="mt-4 animate-pulse sm:mt-5">
        <div className="h-8 w-32 rounded-lg bg-line-soft" />
        <div className="mt-3 h-2 rounded-full bg-line-soft" />
      </div>
    );
  }

  const eaten = totals.protein;
  const toGo = goal - eaten;

  return (
    <div className="mt-4 sm:mt-5">
      <p className="flex items-baseline gap-2">
        <span className="font-display text-3xl leading-none font-bold tracking-tight tabular-nums">
          <AnimatedNumber value={eaten} format={formatGrams} />
        </span>
        <span className="text-muted">protein</span>
      </p>

      <div
        role="progressbar"
        aria-label="Protein eaten against your daily protein goal"
        aria-valuemin={0}
        aria-valuemax={goal}
        aria-valuenow={Math.min(Math.round(eaten), goal)}
        aria-valuetext={`${formatGrams(eaten)} of ${formatGrams(goal)} protein`}
        className="mt-3 h-2 overflow-hidden rounded-full bg-line-soft"
      >
        <div
          className="animate-grow-right stagger-2 h-full rounded-full bg-protein transition-[width] duration-500 ease-out"
          style={{ width: `${Math.min(eaten / goal, 1) * 100}%` }}
        />
      </div>

      <div className="mt-2 flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="-ml-2">
          <GoalControl kind="protein" goal={goal} onSave={onSaveGoal} />
        </div>
        <p className={`py-1 font-semibold tabular-nums ${toGo > 0 ? "text-protein" : "text-ok-ink"}`}>
          {toGo > 0 ? (
            <>
              <AnimatedNumber value={toGo} format={formatGrams} /> to go
            </>
          ) : (
            <span key="reached" className="animate-pop inline-block">
              Goal reached
            </span>
          )}
        </p>
      </div>
    </div>
  );
}

/** Each macro's share of today's calories (not grams: fat has more than twice the calories per gram). */
function MacroBreakdown({ totals }: { totals: Totals | null }) {
  if (!totals) {
    return (
      <div aria-hidden="true" className="mt-4 flex animate-pulse items-center gap-5">
        <div className="h-[120px] w-[120px] shrink-0 rounded-full border-[16px] border-line-soft" />
        <div className="flex-1 space-y-3">
          <div className="h-4 rounded bg-line-soft" />
          <div className="h-4 rounded bg-line-soft" />
          <div className="h-4 rounded bg-line-soft" />
        </div>
      </div>
    );
  }

  const energy = MACROS.map((macro) => totals[macro.key] * macro.caloriesPerGram);
  const energyTotal = energy.reduce((sum, value) => sum + value, 0);
  const macros = Object.fromEntries(
    MACROS.map((macro, index) => [
      macro.key,
      {
        grams: totals[macro.key],
        calories: energy[index],
        percent: energyTotal > 0 ? Math.round((energy[index] / energyTotal) * 100) : 0,
      },
    ]),
  ) as Record<Macro, MacroShare>;

  return (
    <>
      <MacroDonut
        compact
        macros={macros}
        centerValue={totals.calories}
        centerLabel="cal today"
        caption="Today's macros"
        gramsHeader="Eaten"
      />
      <p className="mt-2 text-xs text-muted">
        {energyTotal > 0 ? "Share of today’s calories" : "Your protein, carbs and fat split appears as you log food."}
      </p>
    </>
  );
}

/** The day at a glance, laid out like a nutrition label: calories first under a heavy rule, then macros. */
export default function DailySummary({ totals, goals, onSaveGoal }: Props) {
  return (
    <section
      aria-labelledby="summary-heading"
      className="animate-fade-up grid rounded-2xl border border-line bg-surface md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]"
    >
      <div className="p-4 sm:p-6">
        <h2
          id="summary-heading"
          className="border-b-[6px] border-ink pb-1.5 font-display text-xl font-extrabold tracking-tight sm:text-2xl"
        >
          Calories today
        </h2>
        <CalorieGoal totals={totals} goal={goals?.calories ?? null} onSaveGoal={onSaveGoal} />
        <h2 className="mt-8 border-b-[6px] border-ink pb-1.5 font-display text-xl font-extrabold tracking-tight sm:text-2xl">
          Protein today
        </h2>
        <ProteinGoal totals={totals} goal={goals?.protein ?? null} onSaveGoal={onSaveGoal} />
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
