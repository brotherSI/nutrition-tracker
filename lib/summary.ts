import { daysBetween, periodRange } from "./dates";
import type { DayTotals, Period, PeriodStats, Summary } from "./types";

// Turns daily totals into week, month and year summaries. Pure; safe to import anywhere.

const NUTRIENTS = ["calories", "protein", "carbs", "fat"] as const;

const round1 = (value: number) => Math.round(value * 10) / 10;

export function periodStats(days: DayTotals[]): PeriodStats {
  const total = { calories: 0, protein: 0, carbs: 0, fat: 0 };
  for (const day of days) for (const key of NUTRIENTS) total[key] += day[key];

  const average = { calories: 0, protein: 0, carbs: 0, fat: 0 };
  for (const key of NUTRIENTS) {
    average[key] = days.length ? round1(total[key] / days.length) : 0;
    total[key] = round1(total[key]);
  }

  return {
    daysLogged: days.length,
    average,
    total,
    // The same rules as today's summary: calories are a limit, protein a target.
    daysWithinCalorieGoal: days.filter((day) => day.calories <= day.calorieGoal).length,
    daysProteinGoalReached: days.filter((day) => day.protein >= day.proteinGoal).length,
  };
}

/** Builds the summary for the period containing date, from that period's logged days. */
export function summarize(period: Period, date: string, days: DayTotals[]): Summary {
  const { start, end } = periodRange(period, date);
  const inRange = days.filter((day) => day.date >= start && day.date <= end);
  const summary: Summary = {
    period,
    start,
    end,
    daysInPeriod: daysBetween(start, end),
    stats: periodStats(inRange),
    days: inRange.map((day) => ({ ...day, ...roundNutrients(day) })),
  };

  if (period === "year") {
    const year = start.slice(0, 4);
    summary.months = Array.from({ length: 12 }, (_, index) => {
      const month = `${year}-${String(index + 1).padStart(2, "0")}`;
      return { month, ...periodStats(inRange.filter((day) => day.date.startsWith(month))) };
    });
  }
  return summary;
}

function roundNutrients(day: DayTotals) {
  return Object.fromEntries(NUTRIENTS.map((key) => [key, round1(day[key])])) as Pick<DayTotals, (typeof NUTRIENTS)[number]>;
}
