import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { isValidDate } from "@/lib/dates";
import { getGoals, setGoals } from "@/lib/db";
import { GOAL_LIMITS, type GoalKind, type Goals } from "@/lib/types";

// The calorie goal keeps its original field name, `goal`, so older clients still work.
const FIELDS: Record<GoalKind, string> = { calories: "goal", protein: "proteinGoal" };
const UNITS: Record<GoalKind, string> = { calories: "", protein: " g" };
const NAMES: Record<GoalKind, string> = { calories: "Goal", protein: "Protein goal" };

function toBody(goals: Goals) {
  return { goal: goals.calories, proteinGoal: goals.protein };
}

export async function GET() {
  const user = await requireApiUser();
  if (user instanceof NextResponse) return user;
  return NextResponse.json(toBody(await getGoals(user.id)));
}

/**
 * Body: { goal?, proteinGoal?, date? }, with at least one goal. date is the user's
 * today; when given, the new goals also apply to that day's history. Responds with both goals.
 */
export async function PUT(request: NextRequest) {
  const user = await requireApiUser();
  if (user instanceof NextResponse) return user;
  const body: unknown = await request.json().catch(() => null);
  const fields = (body ?? {}) as Record<string, unknown>;

  const updates: Partial<Goals> = {};
  for (const kind of Object.keys(FIELDS) as GoalKind[]) {
    const value = fields[FIELDS[kind]];
    if (value === undefined) continue;
    const { min, max } = GOAL_LIMITS[kind];
    if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) {
      return NextResponse.json(
        {
          error: `${NAMES[kind]} must be a whole number from ${min.toLocaleString("en-US")} to ${max.toLocaleString("en-US")}${UNITS[kind]}.`,
        },
        { status: 400 },
      );
    }
    updates[kind] = value;
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "Send goal or proteinGoal." }, { status: 400 });
  }
  if (fields.date !== undefined && !isValidDate(fields.date)) {
    return NextResponse.json({ error: "date must be a valid YYYY-MM-DD date" }, { status: 400 });
  }

  await setGoals(user.id, updates, fields.date);
  return NextResponse.json(toBody(await getGoals(user.id)));
}
