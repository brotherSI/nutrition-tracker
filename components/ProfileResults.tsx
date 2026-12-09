"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import AnimatedNumber from "@/components/AnimatedNumber";
import ErrorNotice from "@/components/ErrorNotice";
import MacroDonut from "@/components/MacroDonut";
import { CalendarIcon, DropIcon, InfoIcon, PencilIcon, ScaleIcon } from "@/components/icons";
import { displayDate } from "@/lib/dates";
import { formatCalories } from "@/lib/nutrition";
import {
  ACTIVITY_OPTIONS,
  GOAL_LABELS,
  GOAL_TIPS,
  PACE_OPTIONS,
  PROFILE_LIMITS,
  type NutritionTargets,
  type SavedProfile,
  type UnitSystem,
  type UserProfile,
} from "@/lib/profile";
import { formatWeight } from "@/lib/profile-form";
import { FAT_MIN_PER_KG, FAT_SHARE, KCAL_PER_KG_BODYWEIGHT, MIN_CALORIES, TRAINING_DAY_EXTRA_WATER_ML, WATER_ML_PER_KG } from "@/lib/targets";
import { kgToLb, lbToKg } from "@/lib/units";

type Props = {
  saved: SavedProfile;
  onEdit: () => void;
  onRecalculate: () => Promise<void>;
  /** Copies the targets into the Today page's goals. Resolves to an error message, or null. */
  onStartTracking: () => Promise<string | null>;
  /** Saves a new weight and recalculates. Resolves to an error message, or null. */
  onUpdateWeight: (weightKg: number) => Promise<string | null>;
};

const number = (value: number, decimals = 1) =>
  new Intl.NumberFormat("en-US", { maximumFractionDigits: decimals }).format(value);

const litres = (ml: number) => `${number(ml / 1000)} L`;

/** "−0.5 kg" / "+0.25 lb", with a real minus sign. */
function formatChange(kg: number, units: UnitSystem): string {
  const value = units === "metric" ? kg : kgToLb(kg);
  const sign = value < 0 ? "−" : value > 0 ? "+" : "";
  return `${sign}${number(Math.abs(value), 2)} ${units === "metric" ? "kg" : "lb"}`;
}

function adjustmentText(adjustment: number): string {
  if (adjustment === 0) return "your maintenance calories";
  const percent = Math.round(Math.abs(adjustment) * 100);
  return `${percent}% ${adjustment < 0 ? "below" : "above"} maintenance`;
}

function Card({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-muted">
        <span className="text-basil-ink">{icon}</span>
        {title}
      </h3>
      <div className="mt-2">{children}</div>
    </div>
  );
}

function Big({ children }: { children: ReactNode }) {
  return <p className="font-display text-3xl leading-none font-bold tracking-tight">{children}</p>;
}

function WeightCard({ profile, onUpdateWeight }: { profile: UserProfile; onUpdateWeight: Props["onUpdateWeight"] }) {
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const unit = profile.units === "metric" ? "kg" : "lb";

  async function submit(event: FormEvent) {
    event.preventDefault();
    const n = Number(value.trim());
    const kg = profile.units === "metric" ? n : lbToKg(n);
    const { min, max } = PROFILE_LIMITS.weightKg;
    if (value.trim() === "" || !Number.isFinite(n) || kg < min || kg > max) {
      setError(
        profile.units === "metric"
          ? `Enter a weight from ${min} to ${max} kg.`
          : `Enter a weight from ${Math.ceil(kgToLb(min))} to ${Math.floor(kgToLb(max))} lb.`,
      );
      return;
    }
    setSaving(true);
    const failure = await onUpdateWeight(Math.round(kg * 100) / 100);
    setSaving(false);
    setError(failure);
    if (!failure) setValue("");
  }

  return (
    <form onSubmit={submit} noValidate className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-muted">
        <ScaleIcon className="h-4 w-4 text-basil-ink" />
        Weighed yourself?
      </h3>
      <p className="mt-1 text-sm text-muted">
        Currently {formatWeight(profile.weightKg, profile.units)}. Log a new weight and your targets update automatically.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <label htmlFor="new-weight" className="sr-only">
          New weight in {unit === "kg" ? "kilograms" : "pounds"}
        </label>
        <div className="relative w-36">
          <input
            id="new-weight"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "new-weight-error" : undefined}
            placeholder="New weight"
            className="w-full rounded-lg border border-line bg-surface px-3 py-2 pr-10 text-base tabular-nums placeholder:text-faint focus:border-basil aria-[invalid=true]:border-over"
          />
          <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted">
            {unit}
          </span>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg border border-line px-3.5 py-2 font-semibold hover:bg-paper disabled:opacity-60"
        >
          {saving ? "Updating…" : "Update weight"}
        </button>
      </div>
      {error && (
        <p id="new-weight-error" className="animate-expand mt-1.5 text-sm text-over">
          {error}
        </p>
      )}
    </form>
  );
}

/** The maths in plain language, with the user's own numbers. */
function WhyTheseNumbers({ profile, targets }: { profile: UserProfile; targets: NutritionTargets }) {
  const activity = ACTIVITY_OPTIONS.find((option) => option.value === profile.activityLevel)!;
  const lean = profile.bodyFatPercent ? profile.weightKg * (1 - profile.bodyFatPercent / 100) : null;
  const dailyDifference = targets.calories - targets.tdee;
  const imperialNote = profile.units === "imperial" ? " (the formulas work in kilograms and centimetres)" : "";

  return (
    <details className="group rounded-2xl border border-line bg-surface">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-2xl p-4 font-display text-lg font-bold sm:p-5 [&::-webkit-details-marker]:hidden">
        Why these numbers?
        <span aria-hidden="true" className="text-2xl leading-none font-normal text-muted group-open:rotate-45">
          +
        </span>
      </summary>
      <ol className="animate-expand list-decimal space-y-3 px-4 pb-5 pl-9 text-sm leading-relaxed sm:px-5 sm:pl-10">
        <li>
          <strong>Energy at rest (BMR): {formatCalories(targets.bmr)} kcal.</strong>{" "}
          {targets.bmrFormula === "katch-mcardle" && lean !== null ? (
            <>
              Because you gave your body fat ({number(profile.bodyFatPercent!)}%), we used the Katch-McArdle formula,
              which works from lean mass: 370 + 21.6 × {number(lean)} kg lean mass.
            </>
          ) : (
            <>
              This is what your body burns just keeping you alive. We used the Mifflin-St Jeor formula
              {imperialNote}: 10 × {number(profile.weightKg)} kg + 6.25 × {number(profile.heightCm)} cm − 5 × {profile.age}{" "}
              years {profile.sex === "male" ? "+ 5" : "− 161"}.
            </>
          )}
        </li>
        <li>
          <strong>Maintenance (TDEE): {formatCalories(targets.tdee)} kcal.</strong> Moving around and exercise add to that.
          For “{activity.label}” we multiply your BMR by {targets.activityMultiplier}. Eating this much would keep your
          weight about the same.
        </li>
        <li>
          <strong>Your target: {formatCalories(targets.calories)} kcal.</strong>{" "}
          {targets.adjustment === 0
            ? "To maintain, the target is your maintenance calories."
            : `For “${GOAL_LABELS[profile.goal]}” at a ${profile.pace} pace, we set it ${adjustmentText(targets.adjustment)}.`}
          {targets.floorApplied && (
            <>
              {" "}
              That came out below your safety floor, so we raised it to {formatCalories(targets.floor)} kcal: we never go
              below your BMR or {formatCalories(MIN_CALORIES[profile.sex])} kcal, whichever is higher.
            </>
          )}
        </li>
        <li>
          <strong>Macros.</strong> Protein is {targets.proteinPerKg} g per kg of bodyweight for your goal, so{" "}
          {targets.macros.protein.grams} g. Fat is {FAT_SHARE * 100}% of your calories
          {targets.fatMinimumApplied ? `, raised to the minimum of ${FAT_MIN_PER_KG} g per kg` : ""}: {targets.macros.fat.grams} g.
          Carbs fill the rest: {targets.macros.carbs.grams} g. Protein and carbs have 4 kcal per gram, fat has 9.
        </li>
        <li>
          <strong>Weight change.</strong>{" "}
          {Math.round(dailyDifference) === 0 ? (
            "Eating at maintenance, your weight should stay about the same."
          ) : (
            <>
              A {dailyDifference < 0 ? "deficit" : "surplus"} of {formatCalories(Math.abs(dailyDifference))} kcal a day is{" "}
              {formatCalories(Math.abs(dailyDifference) * 7)} kcal a week. About {formatCalories(KCAL_PER_KG_BODYWEIGHT)} kcal
              equals 1 kg of body weight, so expect around {formatChange(targets.weeklyChangeKg, profile.units)} a week. Real
              progress goes up and down from week to week.
            </>
          )}
        </li>
        <li>
          <strong>Water.</strong> {WATER_ML_PER_KG} ml per kg of bodyweight is {litres(targets.water.restDayMl)}, plus{" "}
          {litres(TRAINING_DAY_EXTRA_WATER_ML)} on training days. Food and other drinks count towards it.
        </li>
      </ol>
    </details>
  );
}

export default function ProfileResults({ saved, onEdit, onRecalculate, onStartTracking, onUpdateWeight }: Props) {
  const { profile, targets } = saved;
  const [starting, setStarting] = useState(false);
  const [recalculating, setRecalculating] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const pace = PACE_OPTIONS.find((option) => option.value === profile.pace)!.label;
  const trains = profile.trainingDaysPerWeek > 0;

  async function start() {
    setStarting(true);
    setStartError(null);
    const failure = await onStartTracking();
    // On success the page navigates away, so only reset on failure.
    if (failure) {
      setStartError(failure);
      setStarting(false);
    }
  }

  async function recalculate() {
    setRecalculating(true);
    await onRecalculate();
    setRecalculating(false);
  }

  return (
    <section aria-labelledby="results-heading" className="mx-auto max-w-4xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 id="results-heading" tabIndex={-1} className="font-display text-3xl font-extrabold tracking-tight outline-none sm:text-4xl">
            {profile.name ? `${profile.name}’s daily targets` : "Your daily targets"}
          </h1>
          <p className="mt-1 text-muted">
            {GOAL_LABELS[profile.goal]}
            {profile.goal !== "maintain" && ` · ${pace} pace`} · {formatWeight(profile.weightKg, profile.units)}
          </p>
        </div>
        <button
          type="button"
          onClick={onEdit}
          className="flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3.5 py-2 font-semibold hover:bg-paper"
        >
          <PencilIcon className="h-4 w-4" />
          Edit profile
        </button>
      </div>

      <div className="animate-fade-up stagger-1 mt-6 grid gap-4 md:grid-cols-2">
        {/* Hero: modelled on a nutrition label, like the Today summary. */}
        <div className="rounded-2xl border border-line bg-surface p-4 sm:p-6">
          <h2 className="border-b-[6px] border-ink pb-1.5 font-display text-xl font-extrabold tracking-tight sm:text-2xl">
            Daily calories
          </h2>
          <p className="mt-4 flex items-baseline gap-2">
            <span className="font-display text-6xl leading-none font-bold tracking-tight">
              <AnimatedNumber value={targets.calories} format={formatCalories} duration={800} />
            </span>
            <span className="text-muted">kcal</span>
          </p>
          <p className="mt-2 text-sm text-muted">{targets.floorApplied ? "Raised to your safety floor" : `Set ${adjustmentText(targets.adjustment)}`}</p>

          <dl className="mt-5 grid grid-cols-2 gap-3 border-t border-line pt-4">
            <div>
              <dt className="text-sm text-muted">BMR (at rest)</dt>
              <dd className="font-display text-xl font-bold">
                <AnimatedNumber value={targets.bmr} format={formatCalories} />
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted">TDEE (maintenance)</dt>
              <dd className="font-display text-xl font-bold">
                <AnimatedNumber value={targets.tdee} format={formatCalories} />
              </dd>
            </div>
          </dl>

          {targets.floorApplied && (
            <p className="animate-expand mt-4 flex gap-2 rounded-xl border border-warn/40 bg-warn/10 p-3 text-sm">
              <InfoIcon className="mt-0.5 h-4 w-4 shrink-0 text-warn-ink" />
              <span>
                Your goal’s target would have been below {formatCalories(targets.floor)} kcal, so we’ve set it there. Eating
                less than your BMR or {formatCalories(MIN_CALORIES[profile.sex])} kcal isn’t recommended without
                professional support.
              </span>
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-line bg-surface p-4 sm:p-6">
          <h2 className="border-b-[3px] border-ink pb-1.5 font-display text-lg font-bold tracking-tight sm:text-xl">Macros</h2>
          <MacroDonut
            macros={targets.macros}
            centerValue={targets.calories}
            centerLabel="kcal a day"
            caption="Daily macro targets"
          />
        </div>
      </div>

      <div className="animate-fade-up stagger-2 mt-4 grid gap-4 sm:grid-cols-3">
        <Card icon={<DropIcon className="h-4 w-4" />} title="Water">
          <Big>{litres(targets.water.restDayMl)}</Big>
          <p className="mt-1.5 text-sm text-muted">
            {trains ? `${litres(targets.water.trainingDayMl)} on training days` : "a day"}
          </p>
        </Card>

        <Card icon={<ScaleIcon className="h-4 w-4" />} title="Expected weekly change">
          {targets.weeklyChangeKg === 0 ? (
            <>
              <Big>Steady</Big>
              <p className="mt-1.5 text-sm text-muted">Your weight should hold</p>
            </>
          ) : (
            <>
              <Big>{formatChange(targets.weeklyChangeKg, profile.units)}</Big>
              <p className="mt-1.5 text-sm text-muted">
                a week, {targets.weeklyChangeKg < 0 ? "lost" : "gained"} on average
              </p>
            </>
          )}
        </Card>

        <Card icon={<CalendarIcon className="h-4 w-4" />} title="Estimated goal date">
          {targets.goalDate && targets.weeksToGoal !== null && profile.targetWeightKg ? (
            <>
              <Big>{displayDate(targets.goalDate, { day: "numeric", month: "short", year: "numeric" })}</Big>
              <p className="mt-1.5 text-sm text-muted">
                {formatWeight(profile.targetWeightKg, profile.units)} in about {targets.weeksToGoal}{" "}
                {targets.weeksToGoal === 1 ? "week" : "weeks"}
              </p>
            </>
          ) : (
            <p className="text-sm text-muted">
              {profile.goal === "maintain"
                ? "No target date while maintaining."
                : profile.targetWeightKg
                  ? "Too far off to estimate at this pace."
                  : "Add a target weight in your profile to see an estimate."}
            </p>
          )}
        </Card>
      </div>

      <p className="mt-3 text-sm text-muted">
        BMI {number(targets.bmi)} · {targets.bmiCategory}.{" "}
        <span className="text-faint">BMI doesn’t tell muscle from fat, so treat it as a rough guide only.</span>
      </p>

      <div className="animate-fade-up stagger-3 mt-6 grid items-start gap-4 md:grid-cols-2">
        <div className="space-y-4">
          <WhyTheseNumbers profile={profile} targets={targets} />
          <WeightCard profile={profile} onUpdateWeight={onUpdateWeight} />
        </div>

        <div className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
          <h2 className="font-display text-lg font-bold">Tips for “{GOAL_LABELS[profile.goal]}”</h2>
          <ul className="mt-3 space-y-2.5 text-sm leading-relaxed">
            {GOAL_TIPS[profile.goal].slice(0, 5).map((tip, index) => (
              <li
                key={tip}
                className="animate-fade-up flex gap-2.5"
                style={{ animationDelay: `${300 + index * 70}ms` }}
              >
                <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-basil" />
                {tip}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {startError && <ErrorNotice message={startError} className="mt-6" />}

      <div className="mt-6 flex flex-col-reverse gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onEdit}
            className="rounded-lg border border-line bg-surface px-4 py-2.5 font-semibold hover:bg-paper"
          >
            Edit profile
          </button>
          <button
            type="button"
            onClick={recalculate}
            disabled={recalculating}
            className="rounded-lg border border-line bg-surface px-4 py-2.5 font-semibold hover:bg-paper disabled:opacity-60"
          >
            {recalculating ? "Recalculating…" : "Recalculate"}
          </button>
        </div>
        <div className="flex flex-col items-stretch gap-1 sm:items-end">
          <button
            type="button"
            onClick={start}
            disabled={starting}
            aria-describedby="start-tracking-hint"
            className="rounded-lg bg-basil px-5 py-2.5 font-semibold text-white hover:bg-basil-dark disabled:opacity-60"
          >
            {starting ? "Saving goals…" : "Start tracking"}
          </button>
          <p id="start-tracking-hint" className="text-xs text-muted">
            Sets your calorie and protein goals on Today.
          </p>
        </div>
      </div>

      <p className="mt-8 rounded-xl bg-line-soft px-4 py-3 text-sm text-muted">
        These are estimates, not medical advice. Consult a professional if you have health conditions.
      </p>
    </section>
  );
}
