import {
  PROFILE_LIMITS,
  goalDirection,
  type ActivityLevel,
  type GoalType,
  type Pace,
  type Sex,
  type TrainingType,
  type UnitSystem,
  type UserProfile,
} from "./profile";
import { calculateBmi } from "./targets";
import { cmToFeetInches, feetInchesToCm, kgToLb, lbToKg, oneDecimal } from "./units";

// The Profile & Goals form: what's typed so far (as strings, so half-typed
// numbers survive), switching units, and validation for each step. Messages
// are written for users and use the units they picked.

export type Draft = {
  name: string;
  age: string;
  sex: Sex | "";
  units: UnitSystem;
  /** kg or lb, depending on `units`. */
  weight: string;
  heightCm: string;
  heightFt: string;
  heightIn: string;
  bodyFat: string;
  bodyFatUnknown: boolean;
  activityLevel: ActivityLevel | "";
  trainingDays: string;
  trainingType: TrainingType | "";
  goal: GoalType | "";
  pace: Pace;
  /** kg or lb, depending on `units`. */
  targetWeight: string;
  /**
   * What was typed before the last unit switch, so switching straight back
   * restores it exactly instead of converting twice (176 lb → 79.8 kg → 175.9 lb).
   */
  beforeSwitch?: { units: UnitSystem; typed: MeasurementFields; converted: MeasurementFields };
};

type MeasurementFields = Pick<Draft, "weight" | "targetWeight" | "heightCm" | "heightFt" | "heightIn">;

function measurements(draft: Draft): MeasurementFields {
  const { weight, targetWeight, heightCm, heightFt, heightIn } = draft;
  return { weight, targetWeight, heightCm, heightFt, heightIn };
}

const sameMeasurements = (a: MeasurementFields, b: MeasurementFields) =>
  (Object.keys(a) as (keyof MeasurementFields)[]).every((key) => a[key] === b[key]);

export const FORM_STEPS = ["basics", "body", "activity", "goal"] as const;
export type FormStep = (typeof FORM_STEPS)[number];

export type Field = Exclude<keyof Draft, "units" | "bodyFatUnknown" | "pace" | "beforeSwitch">;
export type Errors = Partial<Record<Field, string>>;

export const EMPTY_DRAFT: Draft = {
  name: "",
  age: "",
  sex: "",
  units: "metric",
  weight: "",
  heightCm: "",
  heightFt: "",
  heightIn: "",
  bodyFat: "",
  bodyFatUnknown: false,
  activityLevel: "",
  trainingDays: "",
  trainingType: "",
  goal: "",
  pace: "moderate",
  targetWeight: "",
};

const text = (value: number) => String(oneDecimal(value));

function weightText(kg: number | null | undefined, units: UnitSystem): string {
  if (kg === null || kg === undefined) return "";
  return text(units === "metric" ? kg : kgToLb(kg));
}

/** Pre-fills the form from a saved profile, for "Edit profile". */
export function draftFromProfile(profile: UserProfile): Draft {
  const { feet, inches } = cmToFeetInches(profile.heightCm);
  return {
    name: profile.name ?? "",
    age: String(profile.age),
    sex: profile.sex,
    units: profile.units,
    weight: weightText(profile.weightKg, profile.units),
    heightCm: text(profile.heightCm),
    heightFt: String(feet),
    heightIn: String(inches),
    bodyFat: profile.bodyFatPercent ? text(profile.bodyFatPercent) : "",
    bodyFatUnknown: !profile.bodyFatPercent,
    activityLevel: profile.activityLevel,
    trainingDays: String(profile.trainingDaysPerWeek),
    trainingType: profile.trainingType ?? "",
    goal: profile.goal,
    pace: profile.pace,
    targetWeight: weightText(profile.targetWeightKg, profile.units),
  };
}

/** A number, null for an empty field, or NaN for something that isn't a number. */
function parse(value: string): number | null {
  const trimmed = value.trim();
  return trimmed === "" ? null : Number(trimmed);
}

const valid = (n: number | null): n is number => n !== null && Number.isFinite(n);

function weightKg(value: string, units: UnitSystem): number | null {
  const n = parse(value);
  if (!valid(n)) return null;
  return units === "metric" ? n : lbToKg(n);
}

function heightCm(draft: Draft): number | null {
  if (draft.units === "metric") {
    const cm = parse(draft.heightCm);
    return valid(cm) ? cm : null;
  }
  const feet = parse(draft.heightFt);
  const inches = parse(draft.heightIn) ?? 0;
  if (!valid(feet) || !Number.isFinite(inches) || inches < 0 || inches >= 12) return null;
  return feetInchesToCm(feet, inches);
}

/** Switches units, converting whatever has been typed so the user doesn't retype it. */
export function switchUnits(draft: Draft, units: UnitSystem): Draft {
  if (units === draft.units) return draft;
  const memory = draft.beforeSwitch;
  if (memory && memory.units === units && sameMeasurements(memory.converted, measurements(draft))) {
    return { ...draft, ...memory.typed, units, beforeSwitch: undefined };
  }

  const convertWeight = (value: string) => {
    const kg = weightKg(value, draft.units);
    return kg === null ? value : weightText(kg, units);
  };
  const cm = heightCm(draft);
  const feetInches = cm === null ? null : cmToFeetInches(cm);
  const converted: MeasurementFields = {
    weight: convertWeight(draft.weight),
    targetWeight: convertWeight(draft.targetWeight),
    heightCm: cm === null ? draft.heightCm : text(cm),
    heightFt: feetInches ? String(feetInches.feet) : draft.heightFt,
    heightIn: feetInches ? String(feetInches.inches) : draft.heightIn,
  };
  return { ...draft, ...converted, units, beforeSwitch: { units: draft.units, typed: measurements(draft), converted } };
}

/** True when a plausible age under 18 is entered: we show advice instead of targets. */
export function isUnderage(draft: Draft): boolean {
  const age = parse(draft.age);
  return valid(age) && age > 0 && age < PROFILE_LIMITS.age.min;
}

function weightRangeText(units: UnitSystem): string {
  const { min, max } = PROFILE_LIMITS.weightKg;
  return units === "metric" ? `${min} to ${max} kg` : `${Math.ceil(kgToLb(min))} to ${Math.floor(kgToLb(max))} lb`;
}

function checkWeight(value: string, units: UnitSystem, label: string): string | undefined {
  const n = parse(value);
  if (n === null) return `Enter your ${label}.`;
  const kg = weightKg(value, units);
  const { min, max } = PROFILE_LIMITS.weightKg;
  // The lb range is rounded inwards (67 to 661 lb), so its ends convert to valid kg.
  if (kg === null || kg < min || kg > max) return `Enter a ${label} from ${weightRangeText(units)}.`;
  return undefined;
}

export function validateStep(step: FormStep, draft: Draft): Errors {
  const errors: Errors = {};

  if (step === "basics") {
    const age = parse(draft.age);
    const { min, max } = PROFILE_LIMITS.age;
    if (age === null) errors.age = "Enter your age.";
    else if (!valid(age) || !Number.isInteger(age) || age <= 0) errors.age = "Enter your age in whole years.";
    else if (age > max) errors.age = `Enter an age from ${min} to ${max}.`;
    // Under 18 isn't an error message; isUnderage() shows advice and blocks the next step.
    if (!draft.sex) errors.sex = "Choose the sex used for the calorie formula.";
    if (draft.name.length > 50) errors.name = "Keep your name to 50 characters.";
  }

  if (step === "body") {
    errors.weight = checkWeight(draft.weight, draft.units, "current weight");

    const cm = heightCm(draft);
    const { min, max } = PROFILE_LIMITS.heightCm;
    // 120–230 cm is 3 ft 11.2 in to 7 ft 6.6 in; the imperial text uses the whole-inch ends inside it.
    const rangeText = draft.units === "metric" ? `${min} to ${max} cm` : "4 ft to 7 ft 6 in";
    if (draft.units === "metric") {
      if (parse(draft.heightCm) === null) errors.heightCm = "Enter your height.";
      else if (cm === null || cm < min || cm > max) errors.heightCm = `Enter a height from ${rangeText}.`;
    } else {
      const inches = parse(draft.heightIn);
      if (parse(draft.heightFt) === null) errors.heightFt = "Enter your height in feet.";
      else if (inches !== null && (!valid(inches) || inches < 0 || inches >= 12)) errors.heightIn = "Enter 0 to 11 inches.";
      else if (cm === null || cm < min || cm > max) errors.heightFt = `Enter a height from ${rangeText}.`;
    }

    if (!draft.bodyFatUnknown) {
      const bodyFat = parse(draft.bodyFat);
      const { min: low, max: high } = PROFILE_LIMITS.bodyFatPercent;
      if (bodyFat !== null && (!valid(bodyFat) || bodyFat < low || bodyFat > high)) {
        errors.bodyFat = `Enter a body fat percentage from ${low} to ${high}, or tick “I don’t know”.`;
      }
    }
  }

  if (step === "activity") {
    if (!draft.activityLevel) errors.activityLevel = "Choose the level that fits your usual week.";
    if (draft.trainingDays === "") errors.trainingDays = "Choose how many days a week you train.";
    else if (draft.trainingDays !== "0" && !draft.trainingType) errors.trainingType = "Choose the kind of training you do most.";
  }

  if (step === "goal") {
    if (!draft.goal) errors.goal = "Choose a goal.";
    else if (goalDirection(draft.goal) !== 0 && draft.targetWeight.trim() !== "") {
      const message = checkWeight(draft.targetWeight, draft.units, "target weight");
      const target = weightKg(draft.targetWeight, draft.units);
      const current = weightKg(draft.weight, draft.units);
      const cm = heightCm(draft);
      if (message) errors.targetWeight = message;
      else if (target !== null && current !== null) {
        const direction = goalDirection(draft.goal);
        if (direction < 0 && target >= current) errors.targetWeight = "For this goal, your target should be below your current weight.";
        else if (direction > 0 && target <= current) errors.targetWeight = "For this goal, your target should be above your current weight.";
        else if (direction < 0 && cm !== null && calculateBmi(target, cm) < 18.5) {
          errors.targetWeight = "That target is below a healthy weight for your height. Please choose a higher one.";
        }
      }
    }
  }

  // Drop the undefined entries so `Object.keys(errors).length` means "has errors".
  return Object.fromEntries(Object.entries(errors).filter(([, message]) => message)) as Errors;
}

/** The finished profile. Only call once every step validates. */
export function draftToProfile(draft: Draft): UserProfile {
  const bodyFat = draft.bodyFatUnknown ? null : parse(draft.bodyFat);
  const trainingDays = Number(draft.trainingDays);
  const keepsTarget = draft.goal !== "maintain" && draft.targetWeight.trim() !== "";
  const name = draft.name.trim();
  // Weights keep two decimals so a pound value survives the round trip (176 lb → 79.83 kg → 176 lb).
  const kg = (value: string) => Math.round(weightKg(value, draft.units)! * 100) / 100;
  return {
    ...(name ? { name } : {}),
    age: Number(draft.age),
    sex: draft.sex as Sex,
    units: draft.units,
    weightKg: kg(draft.weight),
    heightCm: oneDecimal(heightCm(draft)!),
    targetWeightKg: keepsTarget ? kg(draft.targetWeight) : null,
    bodyFatPercent: bodyFat,
    activityLevel: draft.activityLevel as ActivityLevel,
    trainingDaysPerWeek: trainingDays,
    trainingType: trainingDays === 0 ? null : (draft.trainingType as TrainingType),
    goal: draft.goal as GoalType,
    pace: draft.pace,
    updatedAt: new Date().toISOString(),
  };
}

/** Formats a stored kg value in the user's units, e.g. "80 kg" or "176.4 lb". */
export function formatWeight(kg: number, units: UnitSystem): string {
  return `${new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 }).format(oneDecimal(units === "metric" ? kg : kgToLb(kg)))} ${units === "metric" ? "kg" : "lb"}`;
}
