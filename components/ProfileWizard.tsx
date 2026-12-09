"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import ErrorNotice from "@/components/ErrorNotice";
import {
  BalanceIcon,
  BoltIcon,
  CheckIcon,
  ChevronLeftIcon,
  DumbbellIcon,
  InfoIcon,
  SproutIcon,
  TrendDownIcon,
} from "@/components/icons";
import {
  ACTIVITY_OPTIONS,
  GOAL_OPTIONS,
  PACE_OPTIONS,
  TRAINING_TYPE_OPTIONS,
  type GoalType,
  type UserProfile,
} from "@/lib/profile";
import {
  FORM_STEPS,
  draftToProfile,
  isUnderage,
  switchUnits,
  validateStep,
  type Draft,
  type Errors,
  type Field,
  type FormStep,
} from "@/lib/profile-form";
import { ACTIVITY_MULTIPLIERS, GOAL_ADJUSTMENTS } from "@/lib/targets";

type Props = {
  initialDraft: Draft;
  /** Saves the finished profile. Resolves to an error message, or null on success. */
  onComplete: (profile: UserProfile) => Promise<string | null>;
  /** Shown when there's a saved profile to go back to. */
  onCancel?: () => void;
};

const STEP_LABELS = ["Basics", "Body stats", "Activity", "Goal", "Results"];
const STEP_INTROS: Record<FormStep, string> = {
  basics: "A few details for the calorie formula.",
  body: "Used for your calorie, protein and water targets. Pick whichever units you know.",
  activity: "How much you move in a usual week, not your best week.",
  goal: "What you want from the next few months.",
};
const STEP_TITLES: Record<FormStep, string> = {
  basics: "About you",
  body: "Body stats",
  activity: "Activity level",
  goal: "Your goal",
};

const GOAL_ICONS: Record<GoalType, (props: { className?: string }) => ReactNode> = {
  lose: TrendDownIcon,
  shred: BoltIcon,
  maintain: BalanceIcon,
  "lean-bulk": SproutIcon,
  bulk: DumbbellIcon,
};

const INPUT =
  "w-full rounded-lg border border-line bg-surface px-3 py-2 text-base tabular-nums placeholder:text-faint focus:border-basil aria-[invalid=true]:border-over disabled:bg-line-soft disabled:text-faint";

const errorId = (field: Field) => `profile-${field}-error`;

function FieldError({ field, errors }: { field: Field; errors: Errors }) {
  const message = errors[field];
  if (!message) return null;
  return (
    <p id={errorId(field)} className="animate-expand mt-1.5 text-sm text-over">
      {message}
    </p>
  );
}

/** A text box for numbers, with a unit after it. Text (not type=number) so any typo gets a clear message. */
function NumberInput({
  field,
  value,
  onChange,
  errors,
  unit,
  label,
  disabled,
  describedBy,
  className = "",
}: {
  field: Field;
  value: string;
  onChange: (value: string) => void;
  errors: Errors;
  unit: string;
  label: string;
  disabled?: boolean;
  describedBy?: string;
  className?: string;
}) {
  const ids = [errors[field] ? errorId(field) : null, describedBy].filter(Boolean).join(" ");
  return (
    <div className={`relative ${className}`}>
      <input
        id={`profile-${field}`}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        aria-label={label}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={errors[field] ? true : undefined}
        aria-describedby={ids || undefined}
        className={`${INPUT} pr-12`}
      />
      <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted">
        {unit}
      </span>
    </div>
  );
}

type Choice<T extends string> = { value: T; label: string; description?: string; aside?: string; icon?: ReactNode };

/**
 * Radio buttons styled as cards: native radios, so arrow keys move between
 * options and screen readers announce "1 of 5". The tick, not just the colour,
 * shows which one is picked.
 */
function ChoiceCards<T extends string>({
  name,
  legend,
  options,
  value,
  onChange,
  field,
  errors,
  columns = "sm:grid-cols-2",
}: {
  name: string;
  legend: string;
  options: Choice<T>[];
  value: T | "";
  onChange: (value: T) => void;
  field: Field;
  errors: Errors;
  columns?: string;
}) {
  return (
    <fieldset data-invalid={errors[field] ? true : undefined} aria-describedby={errors[field] ? errorId(field) : undefined}>
      <legend className="font-semibold">{legend}</legend>
      <div className={`mt-2 grid gap-2 ${columns}`}>
        {options.map((option) => (
          <label
            key={option.value}
            className={`group relative flex cursor-pointer items-start gap-3 rounded-xl border bg-surface p-3.5 hover:border-faint has-[:checked]:border-basil has-[:checked]:bg-basil-tint has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-basil-ink ${
              errors[field] ? "border-over" : "border-line"
            }`}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              className="sr-only"
            />
            {option.icon && (
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-paper text-basil-ink group-has-[:checked]:bg-surface">
                {option.icon}
              </span>
            )}
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-baseline gap-x-2">
                <span className="font-semibold">{option.label}</span>
                {option.aside && <span className="text-xs text-muted tabular-nums">{option.aside}</span>}
              </span>
              {option.description && <span className="mt-0.5 block text-sm text-muted">{option.description}</span>}
            </span>
            <span
              aria-hidden="true"
              className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-line text-paper group-has-[:checked]:border-basil group-has-[:checked]:bg-basil"
            >
              <CheckIcon className="hidden h-3.5 w-3.5 text-white group-has-[:checked]:block group-has-[:checked]:animate-pop" strokeWidth={3} />
            </span>
          </label>
        ))}
      </div>
      <FieldError field={field} errors={errors} />
    </fieldset>
  );
}

/** A compact row of radio pills, for short choices like units or days a week. */
function Segmented<T extends string>({
  name,
  legend,
  options,
  value,
  onChange,
  field,
  errors = {},
  hint,
}: {
  name: string;
  legend: ReactNode;
  options: Choice<T>[];
  value: T | "";
  onChange: (value: T) => void;
  field?: Field;
  errors?: Errors;
  hint?: string;
}) {
  const error = field ? errors[field] : undefined;
  return (
    <fieldset data-invalid={error ? true : undefined} aria-describedby={error && field ? errorId(field) : undefined}>
      <legend className="font-semibold">{legend}</legend>
      {hint && <p className="mt-0.5 text-sm text-muted">{hint}</p>}
      <div className="mt-2 flex flex-wrap gap-1.5">
        {options.map((option) => (
          <label
            key={option.value}
            className={`flex min-w-11 cursor-pointer items-center justify-center rounded-full border px-3.5 py-1.5 text-sm font-semibold text-muted hover:text-ink has-[:checked]:border-basil has-[:checked]:bg-basil has-[:checked]:text-white has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-basil-ink ${
              error ? "border-over" : "border-line bg-surface"
            }`}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              className="sr-only"
            />
            {option.label}
          </label>
        ))}
      </div>
      {field && <FieldError field={field} errors={errors} />}
    </fieldset>
  );
}

/** "Why we ask" for sex: opens on hover, focus or click, and closes with Escape. */
function InfoTip({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <span
      className="relative inline-flex"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        aria-label={label}
        aria-describedby="sex-tooltip"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(event) => {
          if (event.key === "Escape") setOpen(false);
        }}
        className="flex h-6 w-6 items-center justify-center rounded-full text-muted hover:text-ink"
      >
        <InfoIcon className="h-4 w-4" />
      </button>
      <span
        id="sex-tooltip"
        role="tooltip"
        className={`animate-expand absolute top-full left-1/2 z-10 mt-1.5 w-64 -translate-x-1/2 rounded-lg bg-ink px-3 py-2 text-sm font-normal text-paper shadow-lg ${
          open ? "block" : "hidden"
        }`}
      >
        {children}
      </span>
    </span>
  );
}

function Stepper({ current, furthest, onGoTo }: { current: number; furthest: number; onGoTo: (index: number) => void }) {
  return (
    <div>
      <p className="text-sm font-semibold text-muted">
        Step {current + 1} of {STEP_LABELS.length}
        <span className="text-faint"> · </span>
        <span className="text-ink">{STEP_LABELS[current]}</span>
      </p>
      <div
        role="progressbar"
        aria-label="Profile progress"
        aria-valuemin={1}
        aria-valuemax={STEP_LABELS.length}
        aria-valuenow={current + 1}
        aria-valuetext={`Step ${current + 1} of ${STEP_LABELS.length}: ${STEP_LABELS[current]}`}
        className="mt-2 h-2 overflow-hidden rounded-full bg-line-soft"
      >
        <div
          className="h-full rounded-full bg-basil transition-[width] duration-500 ease-out"
          style={{ width: `${((current + 1) / STEP_LABELS.length) * 100}%` }}
        />
      </div>
      {/* From md: numbered steps with labels. Below md: StepPill, styled like the header tabs. */}
      <ol className="mt-3 hidden grid-cols-5 gap-1 md:grid">
        {STEP_LABELS.map((label, index) => {
          const done = index < current;
          const reachable = index <= furthest && index < FORM_STEPS.length && index !== current;
          const content = (
            <>
              <span
                aria-hidden="true"
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold tabular-nums ${
                  index === current
                    ? "bg-basil text-white"
                    : done
                      ? "bg-basil-tint text-basil-ink"
                      : "border border-line text-muted"
                }`}
              >
                {done ? <CheckIcon className="animate-pop h-3.5 w-3.5" strokeWidth={3} /> : index + 1}
              </span>
              <span className={`hidden truncate text-xs sm:block ${index === current ? "font-semibold text-ink" : "text-muted"}`}>
                {label}
              </span>
              <span className="sr-only">{done ? " (done)" : ""}</span>
            </>
          );
          return (
            <li key={label} aria-current={index === current ? "step" : undefined}>
              {reachable ? (
                <button
                  type="button"
                  onClick={() => onGoTo(index)}
                  className="flex w-full flex-col items-center gap-1 rounded-lg py-1 hover:bg-paper sm:flex-row sm:px-1.5"
                >
                  {content}
                  <span className="sr-only">Go to step {index + 1}</span>
                </button>
              ) : (
                <span className="flex flex-col items-center gap-1 py-1 sm:flex-row sm:px-1.5">{content}</span>
              )}
            </li>
          );
        })}
      </ol>
      <StepPill current={current} furthest={furthest} onGoTo={onGoTo} />
    </div>
  );
}

/**
 * The steps on phones, matching the header's Today / Trends / Profile tabs: one
 * full-width pill, the current step filled green with its name, done steps as
 * ticks (tap to go back), later steps as numbers. The current step's segment
 * grows into place as you move, so the change reads as movement.
 */
function StepPill({ current, furthest, onGoTo }: { current: number; furthest: number; onGoTo: (index: number) => void }) {
  return (
    <ol className="mt-3 flex rounded-full border border-line bg-surface p-0.5 md:hidden">
      {STEP_LABELS.map((label, index) => {
        const isCurrent = index === current;
        const done = index < current;
        const reachable = index <= furthest && index < FORM_STEPS.length && !isCurrent;
        const base = "flex h-8 w-full min-w-0 items-center justify-center gap-1.5 rounded-full px-2 text-sm font-semibold transition-colors duration-300";
        const inner = isCurrent ? (
          <span key={label} className="animate-expand truncate">
            {label}
          </span>
        ) : (
          <>
            <span aria-hidden="true" className="tabular-nums">
              {done ? <CheckIcon className="animate-pop h-4 w-4" strokeWidth={3} /> : index + 1}
            </span>
            <span className="sr-only">
              Step {index + 1}, {label}
              {done ? " (done)" : ""}
            </span>
          </>
        );
        return (
          <li
            key={label}
            aria-current={isCurrent ? "step" : undefined}
            className={`flex min-w-0 basis-0 transition-[flex-grow] duration-300 ease-out ${isCurrent ? "grow-[3]" : "grow"}`}
          >
            {reachable ? (
              <button type="button" onClick={() => onGoTo(index)} className={`${base} text-basil-ink hover:bg-paper`}>
                {inner}
              </button>
            ) : (
              <span className={`${base} ${isCurrent ? "bg-basil text-white" : "text-muted"}`}>{inner}</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function pct(adjustment: number): string {
  const value = Math.round(Math.abs(adjustment) * 100);
  return adjustment < 0 ? `${value}% below maintenance` : `${value}% above maintenance`;
}

export default function ProfileWizard({ initialDraft, onComplete, onCancel }: Props) {
  const [draft, setDraft] = useState(initialDraft);
  const [stepIndex, setStepIndex] = useState(0);
  // Editing a saved profile: every step is already filled in, so any can be jumped to.
  const [furthest, setFurthest] = useState(onCancel ? FORM_STEPS.length - 1 : 0);
  const [errors, setErrors] = useState<Errors>({});
  /** Once a step's Continue was pressed, errors update as the user types. */
  const [checked, setChecked] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const moved = useRef(false);

  const step = FORM_STEPS[stepIndex];
  const underage = isUnderage(draft);
  const units = draft.units;
  const weightUnit = units === "metric" ? "kg" : "lb";

  // After moving between steps, go back to the top (stepper in view, clear of the
  // sticky header) and put focus on the new heading so screen readers announce it.
  useEffect(() => {
    if (!moved.current) return;
    window.scrollTo({ top: 0 });
    headingRef.current?.focus({ preventScroll: true });
  }, [stepIndex]);

  function update(changes: Partial<Draft>) {
    const next = { ...draft, ...changes };
    setDraft(next);
    if (checked) setErrors(validateStep(step, next));
  }

  function goTo(index: number) {
    moved.current = true;
    setStepIndex(index);
    setErrors({});
    setChecked(false);
    setSaveError(null);
  }

  function focusFirstError() {
    requestAnimationFrame(() => {
      const invalid = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalid] input');
      invalid?.focus();
    });
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found = validateStep(step, draft);
    setErrors(found);
    setChecked(true);
    if (Object.keys(found).length > 0) {
      focusFirstError();
      return;
    }
    if (step === "basics" && underage) {
      document.getElementById("underage-notice")?.focus();
      return;
    }
    if (stepIndex < FORM_STEPS.length - 1) {
      goTo(stepIndex + 1);
      setFurthest((value) => Math.max(value, stepIndex + 1));
      return;
    }
    // Steps can be skipped with the stepper while editing, so check them all before saving.
    const badStep = FORM_STEPS.findIndex(
      (other) => Object.keys(validateStep(other, draft)).length > 0 || (other === "basics" && underage),
    );
    if (badStep !== -1) {
      goTo(badStep);
      setErrors(validateStep(FORM_STEPS[badStep], draft));
      setChecked(true);
      focusFirstError();
      return;
    }
    setSaving(true);
    setSaveError(null);
    const failure = await onComplete(draftToProfile(draft));
    setSaving(false);
    if (failure) setSaveError(failure);
  }

  const showsTarget = draft.goal !== "" && draft.goal !== "maintain";

  return (
    <section aria-labelledby="wizard-heading" className="mx-auto max-w-2xl">
      <div className="rounded-2xl border border-line bg-surface p-4 sm:p-6">
        <Stepper current={stepIndex} furthest={furthest} onGoTo={goTo} />
      </div>

      <form ref={formRef} onSubmit={submit} noValidate className="mt-4 rounded-2xl border border-line bg-surface p-4 sm:p-6">
        <h2
          id="wizard-heading"
          ref={headingRef}
          tabIndex={-1}
          className="border-b-[6px] border-ink pb-1.5 font-display text-2xl font-extrabold tracking-tight outline-none sm:text-3xl"
        >
          {STEP_TITLES[step]}
        </h2>
        <p className="mt-2 text-muted">{STEP_INTROS[step]}</p>

        <div key={step} className="animate-fade-up mt-6 space-y-6">
          {step === "basics" && (
            <>
              <div>
                <label htmlFor="profile-name" className="font-semibold">
                  Name <span className="font-normal text-muted">(optional)</span>
                </label>
                <input
                  id="profile-name"
                  type="text"
                  autoComplete="given-name"
                  maxLength={50}
                  value={draft.name}
                  onChange={(event) => update({ name: event.target.value })}
                  aria-invalid={errors.name ? true : undefined}
                  aria-describedby={errors.name ? errorId("name") : undefined}
                  className={`${INPUT} mt-1.5 sm:max-w-sm`}
                />
                <FieldError field="name" errors={errors} />
              </div>

              <div>
                <label htmlFor="profile-age" className="font-semibold">
                  Age
                </label>
                <div className="mt-1.5 max-w-40">
                  <NumberInput
                    field="age"
                    label="Age in years"
                    unit="years"
                    value={draft.age}
                    onChange={(age) => update({ age })}
                    errors={errors}
                    describedBy={underage ? "underage-notice" : undefined}
                  />
                </div>
                <FieldError field="age" errors={errors} />
                {underage && (
                  <div
                    id="underage-notice"
                    tabIndex={-1}
                    role="status"
                    className="animate-expand mt-3 rounded-xl border border-warn/40 bg-warn/10 px-4 py-3 text-sm text-ink outline-none"
                  >
                    <p className="font-semibold">This calculator is for adults (18 and over).</p>
                    <p className="mt-1">
                      Teenagers are still growing, so their needs are different. Please speak to a doctor or registered
                      dietitian about what’s right for you. We won’t calculate calorie targets for under-18s.
                    </p>
                  </div>
                )}
              </div>

              <Segmented
                name="sex"
                legend={
                  <span className="flex items-center gap-1">
                    Sex
                    <InfoTip label="Why we ask about sex">
                      The calorie formula uses sex because, on average, men and women burn energy at different rates. We
                      only use it for this calculation.
                    </InfoTip>
                  </span>
                }
                options={[
                  { value: "male", label: "Male" },
                  { value: "female", label: "Female" },
                ]}
                value={draft.sex}
                onChange={(sex) => update({ sex })}
                field="sex"
                errors={errors}
              />
            </>
          )}

          {step === "body" && (
            <>
              <Segmented
                name="units"
                legend="Units"
                options={[
                  { value: "metric", label: "Metric (kg, cm)" },
                  { value: "imperial", label: "Imperial (lb, ft + in)" },
                ]}
                value={units}
                onChange={(next) => {
                  setDraft(switchUnits(draft, next));
                  setErrors({});
                  setChecked(false);
                }}
              />

              <div>
                <label htmlFor="profile-weight" className="font-semibold">
                  Current weight
                </label>
                <div className="mt-1.5 max-w-48">
                  <NumberInput
                    field="weight"
                    label={`Current weight in ${weightUnit === "kg" ? "kilograms" : "pounds"}`}
                    unit={weightUnit}
                    value={draft.weight}
                    onChange={(weight) => update({ weight })}
                    errors={errors}
                  />
                </div>
                <FieldError field="weight" errors={errors} />
              </div>

              <div>
                {units === "metric" ? (
                  <>
                    <label htmlFor="profile-heightCm" className="font-semibold">
                      Height
                    </label>
                    <div className="mt-1.5 max-w-48">
                      <NumberInput
                        field="heightCm"
                        label="Height in centimetres"
                        unit="cm"
                        value={draft.heightCm}
                        onChange={(heightCm) => update({ heightCm })}
                        errors={errors}
                      />
                    </div>
                    <FieldError field="heightCm" errors={errors} />
                  </>
                ) : (
                  <fieldset>
                    <legend className="font-semibold">Height</legend>
                    <div className="mt-1.5 flex max-w-64 gap-2">
                      <NumberInput
                        field="heightFt"
                        label="Height, feet"
                        unit="ft"
                        value={draft.heightFt}
                        onChange={(heightFt) => update({ heightFt })}
                        errors={errors}
                        className="flex-1"
                      />
                      <NumberInput
                        field="heightIn"
                        label="Height, inches"
                        unit="in"
                        value={draft.heightIn}
                        onChange={(heightIn) => update({ heightIn })}
                        errors={errors}
                        className="flex-1"
                      />
                    </div>
                    <FieldError field="heightFt" errors={errors} />
                    <FieldError field="heightIn" errors={errors} />
                  </fieldset>
                )}
              </div>

              <div>
                <label htmlFor="profile-bodyFat" className="font-semibold">
                  Body fat <span className="font-normal text-muted">(optional)</span>
                </label>
                <p id="bodyfat-hint" className="mt-0.5 text-sm text-muted">
                  If you know it, we use a formula based on lean mass, which suits muscular builds better.
                </p>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-2">
                  <NumberInput
                    field="bodyFat"
                    label="Body fat percentage"
                    unit="%"
                    value={draft.bodyFatUnknown ? "" : draft.bodyFat}
                    onChange={(bodyFat) => update({ bodyFat })}
                    errors={errors}
                    disabled={draft.bodyFatUnknown}
                    describedBy="bodyfat-hint"
                    className="w-36"
                  />
                  <label className="flex cursor-pointer items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={draft.bodyFatUnknown}
                      onChange={(event) => update({ bodyFatUnknown: event.target.checked })}
                      className="h-4 w-4 accent-basil"
                    />
                    I don’t know
                  </label>
                </div>
                <FieldError field="bodyFat" errors={errors} />
              </div>
            </>
          )}

          {step === "activity" && (
            <>
              <ChoiceCards
                name="activity"
                legend="Your usual week"
                options={ACTIVITY_OPTIONS.map((option) => ({
                  ...option,
                  aside: `×${ACTIVITY_MULTIPLIERS[option.value]}`,
                }))}
                value={draft.activityLevel}
                onChange={(activityLevel) => update({ activityLevel })}
                field="activityLevel"
                errors={errors}
                columns=""
              />
              <Segmented
                name="training-days"
                legend="Training days per week"
                options={Array.from({ length: 8 }, (_, days) => ({ value: String(days), label: String(days) }))}
                value={draft.trainingDays}
                onChange={(trainingDays) => update({ trainingDays })}
                field="trainingDays"
                errors={errors}
                hint="Days with a workout or sport. Used for your water target."
              />
              {draft.trainingDays !== "0" && (
                <Segmented
                  name="training-type"
                  legend="Training type"
                  options={TRAINING_TYPE_OPTIONS}
                  value={draft.trainingType}
                  onChange={(trainingType) => update({ trainingType })}
                  field="trainingType"
                  errors={errors}
                />
              )}
            </>
          )}

          {step === "goal" && (
            <>
              <ChoiceCards
                name="goal"
                legend="Goal"
                options={GOAL_OPTIONS.map((option) => {
                  const GoalIcon = GOAL_ICONS[option.value];
                  return { ...option, icon: <GoalIcon className="h-5 w-5" /> };
                })}
                value={draft.goal}
                onChange={(goal) => update({ goal })}
                field="goal"
                errors={errors}
              />

              {draft.goal !== "" && draft.goal !== "maintain" && (
                <Segmented
                  name="pace"
                  legend="Pace"
                  options={PACE_OPTIONS}
                  value={draft.pace}
                  onChange={(pace) => update({ pace })}
                  hint={`${PACE_OPTIONS.find((option) => option.value === draft.pace)?.label}: ${pct(
                    GOAL_ADJUSTMENTS[draft.goal][draft.pace],
                  )}. A gentler pace is easier to stick with.`}
                />
              )}

              {showsTarget && (
                <div>
                  <label htmlFor="profile-targetWeight" className="font-semibold">
                    Target weight <span className="font-normal text-muted">(optional)</span>
                  </label>
                  <p id="target-hint" className="mt-0.5 text-sm text-muted">
                    Add one to see an estimated date for reaching it.
                  </p>
                  <div className="mt-1.5 max-w-48">
                    <NumberInput
                      field="targetWeight"
                      label={`Target weight in ${weightUnit === "kg" ? "kilograms" : "pounds"}`}
                      unit={weightUnit}
                      value={draft.targetWeight}
                      onChange={(targetWeight) => update({ targetWeight })}
                      errors={errors}
                      describedBy="target-hint"
                    />
                  </div>
                  <FieldError field="targetWeight" errors={errors} />
                </div>
              )}
            </>
          )}
        </div>

        {saveError && <ErrorNotice message={saveError} className="mt-6" />}

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <div className="flex gap-2">
            {stepIndex > 0 && (
              <button
                type="button"
                onClick={() => goTo(stepIndex - 1)}
                className="flex items-center gap-1 rounded-lg px-3 py-2 font-semibold text-muted hover:bg-paper hover:text-ink"
              >
                <ChevronLeftIcon className="h-4 w-4" />
                Back
              </button>
            )}
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="rounded-lg px-3 py-2 font-semibold text-muted hover:bg-paper hover:text-ink"
              >
                Cancel
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-basil px-5 py-2.5 font-semibold text-white hover:bg-basil-dark disabled:opacity-60"
          >
            {step === "goal" ? (saving ? "Calculating…" : "See my targets") : "Continue"}
          </button>
        </div>
      </form>
    </section>
  );
}
