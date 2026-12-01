export type Food = {
  id: string;
  name: string;
  servingSize: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
};

/** One food as estimated by Gemini: the same fields as Food, without an id. */
export type NutritionItem = Omit<Food, "id">;

export type NutritionEstimate = {
  items: NutritionItem[];
  totals: Pick<NutritionItem, "calories" | "protein" | "carbs" | "fat">;
};

/** Where an AI-estimated log entry came from; stored in the food_id column. */
export const AI_SOURCES = ["ai-text", "ai-photo"] as const;
export type AiSource = (typeof AI_SOURCES)[number];

/** Meals in the order they're shown in the log. */
export const MEALS = ["breakfast", "lunch", "dinner", "snack"] as const;
export type Meal = (typeof MEALS)[number];

export const MEAL_LABELS: Record<Meal, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
  snack: "Snack",
};

/** Daily goals: calories are a limit to stay under, protein a target to reach. */
export type Goals = { calories: number; protein: number };
export type GoalKind = keyof Goals;

/** Each goal's default, and the whole-number range the API accepts. */
export const GOAL_LIMITS: Record<GoalKind, { default: number; min: number; max: number }> = {
  calories: { default: 2000, min: 500, max: 10_000 },
  protein: { default: 100, min: 10, max: 500 },
};

type Nutrients = Pick<Food, "calories" | "protein" | "carbs" | "fat">;

/** One logged day's totals, with the goals that applied that day. */
export type DayTotals = Nutrients & {
  date: string;
  entries: number;
  calorieGoal: number;
  proteinGoal: number;
};

export const PERIODS = ["week", "month", "year"] as const;
export type Period = (typeof PERIODS)[number];

/** Totals and averages for a group of days: a whole period, or one month of a year. */
export type PeriodStats = {
  daysLogged: number;
  /** Per logged day; days with nothing logged are left out, not counted as zero. */
  average: Nutrients;
  total: Nutrients;
  daysWithinCalorieGoal: number;
  daysProteinGoalReached: number;
};

export type Summary = {
  period: Period;
  /** First and last day of the period, YYYY-MM-DD. Weeks run Monday to Sunday. */
  start: string;
  end: string;
  daysInPeriod: number;
  stats: PeriodStats;
  /** Every logged day in the period, oldest first. */
  days: DayTotals[];
  /** Year summaries only: one row per calendar month, January first. */
  months?: (PeriodStats & { month: string })[];
};

/** The logging streak: consecutive days with food logged. See lib/streaks.ts. */
export type Streak = {
  /** Days in the streak, including today once food is logged today. */
  current: number;
  /** Longest streak ever. */
  best: number;
  /** done: food is logged today. pending: not yet, but the streak is still alive. */
  today: "done" | "pending";
};

export type LogEntry =Omit<Food, "id"> & {
  id: number;
  date: string;
  foodId: string;
  meal: Meal;
};
