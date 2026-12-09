import type {
  ActivityLevel,
  BmiCategory,
  BmrFormula,
  GoalType,
  MacroTarget,
  NutritionTargets,
  Pace,
  Sex,
  UserProfile,
} from "./profile";

// Pure nutrition maths: no React, no storage, no runtime imports, so it runs
// anywhere (server, browser, and `node --test` directly; see targets.test.ts).
// Keep it that way: only `import type` from other modules.

export const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  very: 1.725,
  athlete: 1.9,
};

/** Change to TDEE for each goal and pace, as a fraction (-0.2 = 20% deficit). */
export const GOAL_ADJUSTMENTS: Record<GoalType, Record<Pace, number>> = {
  lose: { gentle: -0.1, moderate: -0.2, aggressive: -0.25 },
  shred: { gentle: -0.15, moderate: -0.2, aggressive: -0.25 },
  maintain: { gentle: 0, moderate: 0, aggressive: 0 },
  "lean-bulk": { gentle: 0.05, moderate: 0.1, aggressive: 0.15 },
  bulk: { gentle: 0.1, moderate: 0.15, aggressive: 0.2 },
};

/** Protein in grams per kg of bodyweight. */
export const PROTEIN_PER_KG: Record<GoalType, number> = {
  lose: 1.8,
  shred: 2.2,
  maintain: 1.6,
  "lean-bulk": 1.8,
  bulk: 2.0,
};

/** The lowest calorie target we'll ever suggest, before comparing with BMR. */
export const MIN_CALORIES: Record<Sex, number> = { male: 1500, female: 1200 };

export const KCAL_PER_GRAM = { protein: 4, carbs: 4, fat: 9 } as const;
export const FAT_SHARE = 0.25;
export const FAT_MIN_PER_KG = 0.6;
export const WATER_ML_PER_KG = 35;
export const TRAINING_DAY_EXTRA_WATER_ML = 500;
export const KCAL_PER_KG_BODYWEIGHT = 7700;
/** Beyond this, an estimated goal date isn't meaningful. */
export const MAX_WEEKS_TO_GOAL = 520;

const round = (value: number, decimals = 0) => {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
};

/** Mifflin-St Jeor: 10×kg + 6.25×cm − 5×age, +5 for men, −161 for women. */
export function mifflinStJeor(sex: Sex, weightKg: number, heightCm: number, age: number): number {
  return 10 * weightKg + 6.25 * heightCm - 5 * age + (sex === "male" ? 5 : -161);
}

/** Katch-McArdle: 370 + 21.6 × lean body mass (kg). */
export function katchMcArdle(weightKg: number, bodyFatPercent: number): number {
  const leanMassKg = weightKg * (1 - bodyFatPercent / 100);
  return 370 + 21.6 * leanMassKg;
}

/** BMR in kcal/day: Katch-McArdle when body fat is known, otherwise Mifflin-St Jeor. Unrounded. */
export function calculateBmr(
  profile: Pick<UserProfile, "sex" | "weightKg" | "heightCm" | "age" | "bodyFatPercent">,
): { bmr: number; formula: BmrFormula } {
  if (profile.bodyFatPercent !== undefined && profile.bodyFatPercent !== null) {
    return { bmr: katchMcArdle(profile.weightKg, profile.bodyFatPercent), formula: "katch-mcardle" };
  }
  return { bmr: mifflinStJeor(profile.sex, profile.weightKg, profile.heightCm, profile.age), formula: "mifflin-st-jeor" };
}

export function calculateTdee(bmr: number, activityLevel: ActivityLevel): number {
  return bmr * ACTIVITY_MULTIPLIERS[activityLevel];
}

/** The goal's adjustment to TDEE. Pace doesn't matter for maintain. */
export function goalAdjustment(goal: GoalType, pace: Pace): number {
  return GOAL_ADJUSTMENTS[goal][pace];
}

/**
 * The daily calorie target, never below the safety floor: the larger of BMR
 * and 1,500 kcal (men) or 1,200 kcal (women).
 */
export function calorieTarget(
  tdee: number,
  bmr: number,
  sex: Sex,
  goal: GoalType,
  pace: Pace,
): { calories: number; floor: number; floorApplied: boolean } {
  const floor = Math.max(bmr, MIN_CALORIES[sex]);
  const wanted = tdee * (1 + goalAdjustment(goal, pace));
  return wanted < floor ? { calories: floor, floor, floorApplied: true } : { calories: wanted, floor, floorApplied: false };
}

/**
 * Protein from bodyweight; fat at 25% of calories but at least 0.6 g/kg; carbs
 * take what's left (never negative). Grams are whole numbers.
 */
export function calculateMacros(
  calories: number,
  weightKg: number,
  goal: GoalType,
): { macros: Record<"protein" | "carbs" | "fat", MacroTarget>; fatMinimumApplied: boolean } {
  const proteinGrams = round(PROTEIN_PER_KG[goal] * weightKg);
  const fatFromShare = (calories * FAT_SHARE) / KCAL_PER_GRAM.fat;
  const fatMinimum = FAT_MIN_PER_KG * weightKg;
  const fatMinimumApplied = fatMinimum > fatFromShare;
  const fatGrams = round(Math.max(fatFromShare, fatMinimum));
  const remaining = calories - proteinGrams * KCAL_PER_GRAM.protein - fatGrams * KCAL_PER_GRAM.fat;
  const carbGrams = Math.max(0, round(remaining / KCAL_PER_GRAM.carbs));

  const macro = (grams: number, perGram: number): MacroTarget => ({
    grams,
    calories: grams * perGram,
    percent: calories > 0 ? round(((grams * perGram) / calories) * 100) : 0,
  });

  return {
    macros: {
      protein: macro(proteinGrams, KCAL_PER_GRAM.protein),
      carbs: macro(carbGrams, KCAL_PER_GRAM.carbs),
      fat: macro(fatGrams, KCAL_PER_GRAM.fat),
    },
    fatMinimumApplied,
  };
}

/** 35 ml per kg, plus 500 ml on training days. Rounded to the nearest 50 ml. */
export function waterTarget(weightKg: number): { restDayMl: number; trainingDayMl: number } {
  const restDayMl = Math.round((WATER_ML_PER_KG * weightKg) / 50) * 50;
  return { restDayMl, trainingDayMl: restDayMl + TRAINING_DAY_EXTRA_WATER_ML };
}

/** Expected kg per week from a daily surplus (positive) or deficit (negative). */
export function weeklyWeightChange(dailyCalorieDifference: number): number {
  return (dailyCalorieDifference * 7) / KCAL_PER_KG_BODYWEIGHT;
}

/**
 * Weeks to go from the current to the target weight at this weekly change.
 * Null when there's no target, the change is zero, it heads the wrong way, or
 * it would take more than MAX_WEEKS_TO_GOAL.
 */
export function weeksToTarget(weightKg: number, targetWeightKg: number | null | undefined, weeklyChangeKg: number): number | null {
  if (targetWeightKg === undefined || targetWeightKg === null) return null;
  const difference = targetWeightKg - weightKg;
  if (difference === 0 || weeklyChangeKg === 0 || Math.sign(difference) !== Math.sign(weeklyChangeKg)) return null;
  const weeks = Math.ceil(difference / weeklyChangeKg);
  return weeks > MAX_WEEKS_TO_GOAL ? null : weeks;
}

/** The local calendar date `weeks` weeks after `from`, as YYYY-MM-DD. */
export function addWeeks(from: Date, weeks: number): string {
  const date = new Date(from.getFullYear(), from.getMonth(), from.getDate() + weeks * 7);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function calculateBmi(weightKg: number, heightCm: number): number {
  const metres = heightCm / 100;
  return round(weightKg / (metres * metres), 1);
}

/** WHO adult categories. */
export function bmiCategory(bmi: number): BmiCategory {
  if (bmi < 18.5) return "Underweight";
  if (bmi < 25) return "Healthy weight";
  if (bmi < 30) return "Overweight";
  return "Obesity";
}

export class UnderageError extends Error {
  constructor() {
    super("Targets aren’t calculated for under-18s. Please speak to a doctor or registered dietitian.");
    this.name = "UnderageError";
  }
}

/**
 * Calculates every daily target from a profile. Throws UnderageError for
 * anyone under 18. `now` sets "today" for the goal date (handy in tests).
 */
export function calculateTargets(profile: UserProfile, now: Date = new Date()): NutritionTargets {
  if (profile.age < 18) throw new UnderageError();

  const { bmr, formula } = calculateBmr(profile);
  const tdee = calculateTdee(bmr, profile.activityLevel);
  const target = calorieTarget(tdee, bmr, profile.sex, profile.goal, profile.pace);
  const calories = round(target.calories);
  const { macros, fatMinimumApplied } = calculateMacros(calories, profile.weightKg, profile.goal);
  const weeklyChangeKg = weeklyWeightChange(calories - tdee);
  const weeks = profile.goal === "maintain" ? null : weeksToTarget(profile.weightKg, profile.targetWeightKg, weeklyChangeKg);
  const bmi = calculateBmi(profile.weightKg, profile.heightCm);

  return {
    calories,
    bmr: round(bmr),
    bmrFormula: formula,
    activityMultiplier: ACTIVITY_MULTIPLIERS[profile.activityLevel],
    tdee: round(tdee),
    adjustment: goalAdjustment(profile.goal, profile.pace),
    floor: round(target.floor),
    floorApplied: target.floorApplied,
    proteinPerKg: PROTEIN_PER_KG[profile.goal],
    macros,
    fatMinimumApplied,
    water: waterTarget(profile.weightKg),
    // `|| 0` turns a rounded -0 (maintenance with float noise) into a plain 0.
    weeklyChangeKg: round(weeklyChangeKg, 2) || 0,
    goalDate: weeks === null ? null : addWeeks(now, weeks),
    weeksToGoal: weeks,
    bmi,
    bmiCategory: bmiCategory(bmi),
    calculatedAt: now.toISOString(),
  };
}

/**
 * Recalculates targets for an updated profile, e.g. after the user logs a new
 * weight. Same as calculateTargets; named for callers that already have targets.
 */
export function recalculateTargets(profile: UserProfile, now: Date = new Date()): NutritionTargets {
  return calculateTargets(profile, now);
}
