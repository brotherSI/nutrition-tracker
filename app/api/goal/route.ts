import { NextRequest, NextResponse } from "next/server";
import { getCalorieGoal, setCalorieGoal } from "@/lib/db";
import { GOAL_MAX, GOAL_MIN } from "@/lib/types";

export async function GET() {
  return NextResponse.json({ goal: await getCalorieGoal() });
}

export async function PUT(request: NextRequest) {
  const body: unknown = await request.json().catch(() => null);
  const { goal } = (body ?? {}) as { goal?: unknown };

  if (typeof goal !== "number" || !Number.isInteger(goal) || goal < GOAL_MIN || goal > GOAL_MAX) {
    return NextResponse.json(
      { error: `Goal must be a whole number from ${GOAL_MIN.toLocaleString("en-US")} to ${GOAL_MAX.toLocaleString("en-US")}.` },
      { status: 400 },
    );
  }

  await setCalorieGoal(goal);
  return NextResponse.json({ goal });
}
