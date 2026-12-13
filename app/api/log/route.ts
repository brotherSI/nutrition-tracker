import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { isValidDate } from "@/lib/dates";
import { addEntries, addEntry, listEntries } from "@/lib/db";
import { findFood } from "@/lib/foods";
import { parseNutritionItem } from "@/lib/log-validation";
import { AI_SOURCES, MEALS, type AiSource, type Meal, type NutritionItem } from "@/lib/types";

const MAX_ITEMS = 20;

/** Validates AI-estimated items sent from the review step; returns null if any item is invalid. */
function parseItems(value: unknown): NutritionItem[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_ITEMS) return null;

  const items: NutritionItem[] = [];
  for (const raw of value) {
    const item = parseNutritionItem(raw);
    if (!item) return null;
    items.push(item);
  }
  return items;
}

export async function GET(request: NextRequest) {
  const user = await requireApiUser();
  if (user instanceof NextResponse) return user;
  const date = request.nextUrl.searchParams.get("date");
  if (!isValidDate(date)) {
    return NextResponse.json({ error: "date must be a valid YYYY-MM-DD date" }, { status: 400 });
  }
  return NextResponse.json({ entries: await listEntries(user.id, date) });
}

/**
 * Two body shapes, both with an optional meal (default "snack"):
 * - { date, meal, foodId } adds one serving of a built-in food (quick-add).
 * - { date, meal, source, items } adds AI-estimated items the user confirmed.
 */
export async function POST(request: NextRequest) {
  const user = await requireApiUser();
  if (user instanceof NextResponse) return user;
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
    return NextResponse.json({ entries: await addEntries(user.id, date, meal as Meal, source as AiSource, parsed) }, { status: 201 });
  }

  if (typeof foodId !== "string") {
    return NextResponse.json({ error: "foodId is required" }, { status: 400 });
  }

  const food = findFood(foodId);
  if (!food) {
    return NextResponse.json({ error: "Food not found" }, { status: 404 });
  }

  return NextResponse.json({ entry: await addEntry(user.id, date, meal as Meal, food) }, { status: 201 });
}
