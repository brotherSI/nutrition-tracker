import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { isValidDate, periodRange } from "@/lib/dates";
import { listDayTotals } from "@/lib/db";
import { summarize } from "@/lib/summary";
import { PERIODS, type Period } from "@/lib/types";

/** GET ?period=week|month|year&date=YYYY-MM-DD: the summary for the period containing date. */
export async function GET(request: NextRequest) {
  const user = await requireApiUser();
  if (user instanceof NextResponse) return user;
  const period = request.nextUrl.searchParams.get("period");
  const date = request.nextUrl.searchParams.get("date");

  if (!PERIODS.includes(period as Period)) {
    return NextResponse.json({ error: `period must be one of: ${PERIODS.join(", ")}` }, { status: 400 });
  }
  if (!isValidDate(date)) {
    return NextResponse.json({ error: "date must be a valid YYYY-MM-DD date" }, { status: 400 });
  }

  const { start, end } = periodRange(period as Period, date);
  return NextResponse.json(summarize(period as Period, date, await listDayTotals(user.id, start, end)));
}
