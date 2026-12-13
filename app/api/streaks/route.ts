import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { isValidDate } from "@/lib/dates";
import { listDayTotals } from "@/lib/db";
import { computeStreak } from "@/lib/streaks";

/** GET ?date=YYYY-MM-DD (the browser's today): the current and best logging streak. */
export async function GET(request: NextRequest) {
  const user = await requireApiUser();
  if (user instanceof NextResponse) return user;
  const date = request.nextUrl.searchParams.get("date");
  if (!isValidDate(date)) {
    return NextResponse.json({ error: "date must be a valid YYYY-MM-DD date" }, { status: 400 });
  }
  // Read-only: the whole history up to today, one row per logged day.
  return NextResponse.json(computeStreak(await listDayTotals(user.id, "0000-01-01", date), date));
}
