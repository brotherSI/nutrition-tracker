import type { Meal } from "./types";

// Display helpers shared by the client components. Safe to import anywhere.

export type Macro = "protein" | "carbs" | "fat";
export type Totals = Record<"calories" | Macro, number>;

/** Macro display settings. Class names are written out in full so Tailwind finds them. */
export const MACROS: { key: Macro; label: string; short: string; caloriesPerGram: number; dot: string; text: string }[] = [
  { key: "protein", label: "Protein", short: "P", caloriesPerGram: 4, dot: "bg-protein", text: "text-protein" },
  { key: "carbs", label: "Carbs", short: "C", caloriesPerGram: 4, dot: "bg-carbs", text: "text-carbs" },
  { key: "fat", label: "Fat", short: "F", caloriesPerGram: 9, dot: "bg-fat", text: "text-fat" },
];

export function sumTotals(items: Totals[]): Totals {
  return items.reduce(
    (sum, item) => ({
      calories: sum.calories + item.calories,
      protein: sum.protein + item.protein,
      carbs: sum.carbs + item.carbs,
      fat: sum.fat + item.fat,
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 },
  );
}

// A fixed locale, so numbers rendered on the server match the browser's render.
const wholeNumber = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const oneDecimal = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });

export function formatCalories(value: number): string {
  return wholeNumber.format(value);
}

/** Grams to one decimal place, dropping a trailing ".0". */
export function formatGrams(value: number): string {
  return `${oneDecimal.format(value)} g`;
}

export type GoalStatus = "ok" | "warn" | "over";

/** Green until 90% of the goal, amber up to 100%, red once it's passed. */
export function goalStatus(eaten: number, goal: number): GoalStatus {
  if (eaten > goal) return "over";
  if (eaten >= goal * 0.9) return "warn";
  return "ok";
}

export const STATUS_BAR: Record<GoalStatus, string> = {
  ok: "bg-ok",
  warn: "bg-warn",
  over: "bg-over",
};

/** The meal someone is most likely logging at this time of day. */
export function mealForNow(now = new Date()): Meal {
  const hour = now.getHours();
  if (hour >= 4 && hour < 11) return "breakfast";
  if (hour >= 11 && hour < 15) return "lunch";
  if (hour >= 17 && hour < 22) return "dinner";
  return "snack";
}
