import { NextRequest, NextResponse } from "next/server";
import { addEntries, addEntry, listEntries } from "@/lib/db";
import { findFood } from "@/lib/foods";
import { AI_SOURCES, MEALS, type AiSource, type Meal, type NutritionItem } from "@/lib/types";

const MAX_ITEMS = 20;
const MAX_TEXT_LENGTH = 100;

function isValidDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  // Rejects dates that match the format but don't exist, such as 2026-02-31.
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
}

function isAmount(value: unknown, max: number): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= max;
}

/** Validates AI-estimated items sent from the review step; returns null if any item is invalid. */
function parseItems(value: unknown): NutritionItem[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_ITEMS) return null;

  const items: NutritionItem[] = [];
  for (const raw of value) {
    const { name, servingSize, calories, protein, carbs, fat } = (raw ?? {}) as Record<string, unknown>;
    if (typeof name !== "string" || !name.trim() || name.trim().length > MAX_TEXT_LENGTH) return null;
    if (typeof servingSize !== "string" || servingSize.trim().length > MAX_TEXT_LENGTH) return null;
    if (!isAmount(calories, 10_000) || !isAmount(protein, 1000) || !isAmount(carbs, 1000) || !isAmount(fat, 1000)) {
      return null;
    }
    items.push({ name: name.trim(), servingSize: servingSize.trim(), calories, protein, carbs, fat });
  }
  return items;
}

export async function GET(request: NextRequest) {
  const date = request.nextUrl.searchParams.get("date");
  if (!isValidDate(date)) {
    return NextResponse.json({ error: "date must be a valid YYYY-MM-DD date" }, { status: 400 });
  }
  return NextResponse.json({ entries: await listEntries(date) });
}

/**
 * Two body shapes, both with an optional meal (default "snack"):
 * - { date, meal, foodId } adds one serving of a built-in food (quick-add).
 * - { date, meal, source, items } adds AI-estimated items the user confirmed.
 */
export async function POST(request: NextRequest) {
  const body: unknown = await request.json().catch(() => null);
  const { foodId, date, source, items, meal = "snack" } = (body ?? {}) as Record<string, unknown>;

  if (!isValidDate(date)) {
    return NextResponse.json({ error: "date must be a valid YYYY-MM-DD date" }, { status: 400 });
  }
  if (!MEALS.includes(meal as Meal)) {
    return NextResponse.json({ error: `meal must be one of: ${MEALS.join(", ")}` }, { status: 400 });
  }

  if (items !== undefined) {
    if (!AI_SOURCES.includes(source as AiSource)) {
      return NextResponse.json({ error: `source must be one of: ${AI_SOURCES.join(", ")}` }, { status: 400 });
    }
    const parsed = parseItems(items);
    if (!parsed) {
      return NextResponse.json(
        { error: `items must be 1 to ${MAX_ITEMS} foods, each with a name, serving size and valid nutrition values` },
        { status: 400 },
      );
    }
    return NextResponse.json({ entries: await addEntries(date, meal as Meal, source as AiSource, parsed) }, { status: 201 });
  }

  if (typeof foodId !== "string") {
    return NextResponse.json({ error: "foodId is required" }, { status: 400 });
  }

  const food = findFood(foodId);
  if (!food) {
    return NextResponse.json({ error: "Food not found" }, { status: 404 });
  }

  return NextResponse.json({ entry: await addEntry(date, meal as Meal, food) }, { status: 201 });
}
