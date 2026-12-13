import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { isValidDate } from "@/lib/dates";
import { deleteEntry, moveEntry, restoreEntry } from "@/lib/db";
import { findFood } from "@/lib/foods";
import { parseNutritionItem } from "@/lib/log-validation";
import { AI_SOURCES, MEALS, type AiSource, type Meal } from "@/lib/types";

type Context = { params: Promise<{ id: string }> };

async function parseId(context: Context): Promise<number | null> {
  const { id } = await context.params;
  return /^\d+$/.test(id) ? Number(id) : null;
}

/**
 * Undo for DELETE: puts a removed entry back under its old id, from the copy
 * the client kept. Body { date, meal, foodId, name, servingSize, calories,
 * protein, carbs, fat }, checked like any new entry.
 */
export async function PUT(request: NextRequest, context: Context) {
  const user = await requireApiUser();
  if (user instanceof NextResponse) return user;
  const id = await parseId(context);
  if (id === null) {
    return NextResponse.json({ error: "id must be a positive integer" }, { status: 400 });
  }
  const body: unknown = await request.json().catch(() => null);
  const { date, meal, foodId } = (body ?? {}) as Record<string, unknown>;
  const item = parseNutritionItem(body);
  const knownSource =
    typeof foodId === "string" && (findFood(foodId) !== undefined || AI_SOURCES.includes(foodId as AiSource));
  if (!isValidDate(date) || !MEALS.includes(meal as Meal) || !knownSource || !item) {
    return NextResponse.json(
      { error: "Send the removed entry: a valid date, meal, food ID, name, serving size and nutrition values" },
      { status: 400 },
    );
  }
  const entry = await restoreEntry(user.id, { id, date, meal: meal as Meal, foodId: foodId as string, ...item });
  if (!entry) {
    return NextResponse.json({ error: "That entry is already in your log." }, { status: 409 });
  }
  return NextResponse.json({ entry }, { status: 201 });
}

/** Moves an entry to another meal: body { meal }. */
export async function PATCH(request: NextRequest, context: Context) {
  const user = await requireApiUser();
  if (user instanceof NextResponse) return user;
  const id = await parseId(context);
  if (id === null) {
    return NextResponse.json({ error: "id must be a positive integer" }, { status: 400 });
  }
  const body: unknown = await request.json().catch(() => null);
  const { meal } = (body ?? {}) as Record<string, unknown>;
  if (!MEALS.includes(meal as Meal)) {
    return NextResponse.json({ error: `meal must be one of: ${MEALS.join(", ")}` }, { status: 400 });
  }
  const entry = await moveEntry(user.id, id, meal as Meal);
  if (!entry) {
    return NextResponse.json({ error: "Entry not found" }, { status: 404 });
  }
  return NextResponse.json({ entry });
}

export async function DELETE(_request: NextRequest, context: Context) {
  const user = await requireApiUser();
  if (user instanceof NextResponse) return user;
  const id = await parseId(context);
  if (id === null) {
    return NextResponse.json({ error: "id must be a positive integer" }, { status: 400 });
  }
  if (!(await deleteEntry(user.id, id))) {
    return NextResponse.json({ error: "Entry not found" }, { status: 404 });
  }
  return new NextResponse(null, { status: 204 });
}
