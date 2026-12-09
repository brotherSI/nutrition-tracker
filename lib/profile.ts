// The user profile and the daily targets calculated from it. Client-safe:
// other pages (food log, progress) import these types and options from here.
// The maths lives in lib/targets.ts; storage lives in lib/profile-store.ts.

export type Sex = "male" | "female";
export type UnitSystem = "metric" | "imperial";
export type ActivityLevel = "sedentary" | "light" | "moderate" | "very" | "athlete";
export type TrainingType = "weights" | "cardio" | "mixed";
export type GoalType = "lose" | "shred" | "maintain" | "lean-bulk" | "bulk";
export type Pace = "gentle" | "moderate" | "aggressive";
export type BmrFormula = "mifflin-st-jeor" | "katch-mcardle";
export type BmiCategory = "Underweight" | "Healthy weight" | "Overweight" | "Obesity";

/** Everything the user tells us. Body measurements are always stored in metric. */
export interface UserProfile {
  name?: string;
  /** Whole years, 18 to 100. Targets are never calculated for under-18s. */
  age: number;
  sex: Sex;
  /** How the user prefers to see and enter measurements. Storage is metric either way. */
  units: UnitSystem;
  weightKg: number;
  heightCm: number;
  /** Optional, and only meaningful for goals that change weight. */
  targetWeightKg?: number | null;
  /** Optional; when set, BMR uses Katch-McArdle instead of Mifflin-St Jeor. */
  bodyFatPercent?: number | null;
  activityLevel: ActivityLevel;
  /** 0 to 7. */
  trainingDaysPerWeek: number;
  /** Null when the user doesn't train (0 training days). */
  trainingType: TrainingType | null;
  goal: GoalType;
  /** Ignored for "maintain". */
  pace: Pace;
  /** ISO timestamp of the last change. */
  updatedAt: string;
}

export interface MacroTarget {
  grams: number;
  calories: number;
  /** Share of the daily calorie target, 0 to 100. */
  percent: number;
}

/** Personalised daily targets. All energy values are kcal, all whole numbers unless noted. */
export interface NutritionTargets {
  /** The daily calorie target. */
  calories: number;
  bmr: number;
  bmrFormula: BmrFormula;
  activityMultiplier: number;
  /** Maintenance calories: BMR × activity multiplier. */
  tdee: number;
  /** The goal's adjustment to TDEE, e.g. -0.2 for a 20% deficit. */
  adjustment: number;
  /** The lowest target allowed: the larger of BMR and 1,500 (men) / 1,200 (women). */
  floor: number;
  /** True when the goal's target was below the floor and was raised to it. */
  floorApplied: boolean;
  /** Protein grams per kg of bodyweight used for this goal. */
  proteinPerKg: number;
  macros: Record<"protein" | "carbs" | "fat", MacroTarget>;
  /** True when fat was raised to the 0.6 g/kg minimum instead of 25% of calories. */
  fatMinimumApplied: boolean;
  water: { restDayMl: number; trainingDayMl: number };
  /** Expected change per week in kg (7,700 kcal ≈ 1 kg), negative for loss. Two decimals. */
  weeklyChangeKg: number;
  /** Estimated date to reach the target weight (YYYY-MM-DD), or null if there's no target or it can't be reached at this pace. */
  goalDate: string | null;
  weeksToGoal: number | null;
  /** One decimal. */
  bmi: number;
  bmiCategory: BmiCategory;
  /** ISO timestamp. */
  calculatedAt: string;
}

/** A saved profile with the targets calculated from it. */
export interface SavedProfile {
  profile: UserProfile;
  targets: NutritionTargets;
}

/** Realistic input ranges, in metric. */
export const PROFILE_LIMITS = {
  age: { min: 18, max: 100 },
  weightKg: { min: 30, max: 300 },
  heightCm: { min: 120, max: 230 },
  bodyFatPercent: { min: 3, max: 60 },
  trainingDays: { min: 0, max: 7 },
} as const;

export const ACTIVITY_OPTIONS: { value: ActivityLevel; label: string; description: string }[] = [
  { value: "sedentary", label: "Sedentary", description: "Desk job, little exercise" },
  { value: "light", label: "Lightly active", description: "1–3 workouts a week" },
  { value: "moderate", label: "Moderately active", description: "3–5 workouts a week" },
  { value: "very", label: "Very active", description: "6–7 workouts a week" },
  { value: "athlete", label: "Athlete or physical job", description: "Hard training or on your feet all day" },
];

export const TRAINING_TYPE_OPTIONS: { value: TrainingType; label: string }[] = [
  { value: "weights", label: "Weights" },
  { value: "cardio", label: "Cardio" },
  { value: "mixed", label: "Mixed" },
];

export const GOAL_OPTIONS: { value: GoalType; label: string; description: string }[] = [
  { value: "lose", label: "Lose weight", description: "Steady fat loss" },
  { value: "shred", label: "Get shredded", description: "Lose fat while keeping muscle, with higher protein" },
  { value: "maintain", label: "Maintain", description: "Keep your current weight and build better habits" },
  { value: "lean-bulk", label: "Lean bulk", description: "Build muscle with minimal fat gain" },
  { value: "bulk", label: "Bulk up", description: "Maximise muscle and size gain" },
];

export const PACE_OPTIONS: { value: Pace; label: string }[] = [
  { value: "gentle", label: "Gentle" },
  { value: "moderate", label: "Moderate" },
  { value: "aggressive", label: "Aggressive" },
];

export const GOAL_LABELS = Object.fromEntries(GOAL_OPTIONS.map((option) => [option.value, option.label])) as Record<
  GoalType,
  string
>;

/** Which way the goal moves bodyweight: -1 down, 0 none, 1 up. */
export function goalDirection(goal: GoalType): -1 | 0 | 1 {
  if (goal === "lose" || goal === "shred") return -1;
  if (goal === "maintain") return 0;
  return 1;
}

export const GOAL_TIPS: Record<GoalType, string[]> = {
  lose: [
    "Fill half your plate with vegetables: lots of volume for few calories.",
    "Keep protein at every meal; it keeps you full and protects muscle.",
    "Weigh yourself at the same time of day and watch the weekly trend, not daily swings.",
    "Plan for treats instead of banning them, so one off day doesn’t become a week.",
  ],
  shred: [
    "Spread protein across 4–5 meals of roughly equal size.",
    "Keep lifting heavy: it tells your body to hold on to muscle while you diet.",
    "Put most of your carbs around training for better sessions.",
    "Prioritise 7–9 hours of sleep; poor sleep makes fat loss harder and hunger worse.",
    "Expect strength to plateau, not drop. If it falls fast, ease off the pace.",
  ],
  maintain: [
    "Eat at roughly the same times each day; routine makes maintenance easy.",
    "Use the calorie target as a weekly average: a higher day balances a lower one.",
    "Aim for 25–30 g of fibre a day from vegetables, fruit, beans and whole grains.",
    "Check your weight every couple of weeks and recalculate if it drifts.",
  ],
  "lean-bulk": [
    "Add calories slowly; if you gain more than about 0.5% of bodyweight a week, trim back.",
    "Follow a progressive training plan: the surplus only builds muscle if you train for it.",
    "Have a protein-rich meal within a few hours of training.",
    "Track waist measurements alongside weight to keep fat gain in check.",
  ],
  bulk: [
    "Use calorie-dense foods (nuts, oils, whole milk, rice) when appetite runs out.",
    "Eat 4–6 times a day; it’s easier than forcing down three huge meals.",
    "Train each muscle twice a week and add weight or reps over time.",
    "Drink some of your calories with smoothies or shakes if solid food is a struggle.",
  ],
};

/**
 * Checks data read from storage (or later, an API) before the app trusts it.
 * Returns false for anything malformed, including under-18 ages.
 */
export function isUserProfile(value: unknown): value is UserProfile {
  if (!value || typeof value !== "object") return false;
  const p = value as Record<string, unknown>;
  const inRange = (n: unknown, min: number, max: number) => typeof n === "number" && Number.isFinite(n) && n >= min && n <= max;
  const optionalInRange = (n: unknown, min: number, max: number) => n === undefined || n === null || inRange(n, min, max);
  const oneOf = <T extends string>(v: unknown, values: readonly T[]) => typeof v === "string" && (values as readonly string[]).includes(v);

  return (
    (p.name === undefined || typeof p.name === "string") &&
    inRange(p.age, PROFILE_LIMITS.age.min, PROFILE_LIMITS.age.max) &&
    oneOf(p.sex, ["male", "female"]) &&
    oneOf(p.units, ["metric", "imperial"]) &&
    inRange(p.weightKg, PROFILE_LIMITS.weightKg.min, PROFILE_LIMITS.weightKg.max) &&
    inRange(p.heightCm, PROFILE_LIMITS.heightCm.min, PROFILE_LIMITS.heightCm.max) &&
    optionalInRange(p.targetWeightKg, PROFILE_LIMITS.weightKg.min, PROFILE_LIMITS.weightKg.max) &&
    optionalInRange(p.bodyFatPercent, PROFILE_LIMITS.bodyFatPercent.min, PROFILE_LIMITS.bodyFatPercent.max) &&
    oneOf(p.activityLevel, ACTIVITY_OPTIONS.map((o) => o.value)) &&
    Number.isInteger(p.trainingDaysPerWeek) &&
    inRange(p.trainingDaysPerWeek, PROFILE_LIMITS.trainingDays.min, PROFILE_LIMITS.trainingDays.max) &&
    (p.trainingType === null || oneOf(p.trainingType, TRAINING_TYPE_OPTIONS.map((o) => o.value))) &&
    oneOf(p.goal, GOAL_OPTIONS.map((o) => o.value)) &&
    oneOf(p.pace, PACE_OPTIONS.map((o) => o.value)) &&
    typeof p.updatedAt === "string"
  );
}
