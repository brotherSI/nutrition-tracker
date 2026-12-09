import type { NutritionItem } from "./types";

// Checks for food data sent by the client, shared by the log routes. The
// client could send anything, so every field is checked here. Server and
// client safe (no imports with side effects).

export const MAX_TEXT_LENGTH = 100;

function isAmount(value: unknown, max: number): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= max;
}

/**
 * One food's name, serving and nutrition, trimmed. Null if anything is
 * missing or out of range: calories 0 to 10,000, each macro 0 to 1,000 g.
 */
export function parseNutritionItem(raw: unknown): NutritionItem | null {
  const { name, servingSize, calories, protein, carbs, fat } = (raw ?? {}) as Record<string, unknown>;
  if (typeof name !== "string" || !name.trim() || name.trim().length > MAX_TEXT_LENGTH) return null;
  if (typeof servingSize !== "string" || servingSize.trim().length > MAX_TEXT_LENGTH) return null;
  if (!isAmount(calories, 10_000) || !isAmount(protein, 1000) || !isAmount(carbs, 1000) || !isAmount(fat, 1000)) {
    return null;
  }
  return { name: name.trim(), servingSize: servingSize.trim(), calories, protein, carbs, fat };
}
