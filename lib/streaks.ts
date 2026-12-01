import type { DayTotals, Streak } from "@/lib/types";

/**
 * The logging streak: consecutive days with at least one food logged. It's about
 * the habit of tracking, so calories and protein don't matter.
 *
 * Today is still in progress, so it never breaks the streak: the run ending
 * yesterday stays alive until midnight, and today joins it once food is logged.
 */
export function computeStreak(days: DayTotals[], today: string): Streak {
  const logged = new Set(days.filter((day) => day.date <= today && day.entries > 0).map((day) => day.date));
  const state: Streak["today"] = logged.has(today) ? "done" : "pending";

  let current = 0;
  let cursor = state === "done" ? today : addDays(today, -1);
  while (logged.has(cursor)) {
    current++;
    cursor = addDays(cursor, -1);
  }

  let best = 0;
  let run = 0;
  let previous: string | null = null;
  for (const date of [...logged].sort()) {
    run = previous !== null && addDays(previous, 1) === date ? run + 1 : 1;
    best = Math.max(best, run);
    previous = date;
  }

  return { current, best, today: state };
}

/** Streak lengths worth a confetti celebration, with what to say. 30 days is "a month". */
export const STREAK_MILESTONES: Record<number, { title: string; text: string }> = {
  1: { title: "First day logged!", text: "Your streak starts today." },
  3: { title: "3-day streak!", text: "Three days in a row. You’re building a habit." },
  7: { title: "7-day streak!", text: "A full week of logging." },
  30: { title: "30-day streak!", text: "A whole month of logging, every single day." },
  365: { title: "365-day streak!", text: "A full year of logging. Incredible." },
};

function addDays(date: string, amount: number): string {
  const day = new Date(`${date}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() + amount);
  return day.toISOString().slice(0, 10);
}
