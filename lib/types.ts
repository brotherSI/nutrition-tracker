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

/** Daily calorie goal: the default, and the range the API accepts. */
export const GOAL_DEFAULT = 2000;
export const GOAL_MIN = 500;
export const GOAL_MAX = 10_000;

export type LogEntry = Omit<Food, "id"> & {
  id: number;
  date: string;
  foodId: string;
  meal: Meal;
};
