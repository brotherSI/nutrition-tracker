"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import AnimatedNumber from "@/components/AnimatedNumber";
import AppHeader from "@/components/AppHeader";
import ColumnChart, { type Column } from "@/components/ColumnChart";
import MacroDonut, { type MacroShare } from "@/components/MacroDonut";
import ErrorNotice from "@/components/ErrorNotice";
import { ChevronLeftIcon, ChevronRightIcon } from "@/components/icons";
import PastDays, { type PastDaysHandle } from "@/components/PastDays";
import { displayDate, eachDay, localToday, periodRange, shiftPeriod } from "@/lib/dates";
import { MACROS, formatCalories, formatGrams, type Macro } from "@/lib/nutrition";
import { PERIODS, type DayTotals, type Period, type Summary } from "@/lib/types";

const PERIOD_LABELS: Record<Period, string> = { week: "Week", month: "Month", year: "Year" };
const THIS_PERIOD: Record<Period, string> = { week: "This week", month: "This month", year: "This year" };

/** `view` is the period and anchor shown; `key` also counts retries and refreshes. */
type Loaded = { key: string; view: string; summary: Summary };
type Failed = { key: string; message: string };

function periodTitle(summary: Summary): string {
  if (summary.period === "year") return summary.start.slice(0, 4);
  if (summary.period === "month") return displayDate(summary.start, { month: "long", year: "numeric" });
  const sameMonth = summary.start.slice(0, 7) === summary.end.slice(0, 7);
  const from = displayDate(summary.start, sameMonth ? { day: "numeric" } : { day: "numeric", month: "short" });
  return `${from} – ${displayDate(summary.end, { day: "numeric", month: "short", year: "numeric" })}`;
}

const average = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

/** One slot per day (week, month) or per month (year), with the goals that applied. */
function buildSlots(summary: Summary) {
  if (summary.period === "year") {
    return summary.months!.map((month) => {
      const days = summary.days.filter((day) => day.date.startsWith(month.month));
      return {
        key: month.month,
        tick: displayDate(`${month.month}-01`, { month: "short" }),
        title: `${displayDate(`${month.month}-01`, { month: "long", year: "numeric" })} · daily average`,
        logged: month.daysLogged,
        calories: month.daysLogged ? month.average.calories : null,
        protein: month.daysLogged ? month.average.protein : null,
        calorieGoal: days.length ? Math.round(average(days.map((day) => day.calorieGoal))) : null,
        proteinGoal: days.length ? Math.round(average(days.map((day) => day.proteinGoal))) : null,
      };
    });
  }

  const byDate = new Map(summary.days.map((day) => [day.date, day]));
  return eachDay(summary.start, summary.end).map((date, index) => {
    const day = byDate.get(date);
    const dayOfMonth = Number(date.slice(8));
    return {
      key: date,
      // Months label every seventh day (1, 8, 15, 22, 29) so labels never collide on phones.
      tick: summary.period === "week" ? displayDate(date, { weekday: "short" }) : index % 7 === 0 ? String(dayOfMonth) : null,
      title: displayDate(date, { weekday: "short", day: "numeric", month: "short" }),
      logged: day ? 1 : 0,
      calories: day?.calories ?? null,
      protein: day?.protein ?? null,
      calorieGoal: day?.calorieGoal ?? null,
      proteinGoal: day?.proteinGoal ?? null,
    };
  });
}

type Slot = ReturnType<typeof buildSlots>[number];

/** Days without a log have no recorded goal; carry the nearest known one so the goal line stays continuous. */
function fillGoals(slots: Slot[], key: "calorieGoal" | "proteinGoal"): (number | null)[] {
  const known = slots.map((slot) => slot[key]);
  const first = known.find((goal) => goal !== null) ?? null;
  let last = first;
  return known.map((goal) => (goal === null ? last : (last = goal)));
}

function StatTile({
  label,
  value,
  unit,
  note,
  stagger = "",
}: {
  label: string;
  value: ReactNode;
  unit: string;
  note: string;
  stagger?: string;
}) {
  return (
    <div className={`animate-fade-up rounded-2xl border border-line bg-surface p-4 sm:p-5 ${stagger}`}>
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1.5 flex items-baseline gap-1.5">
        <span className="font-display text-3xl leading-none font-bold tracking-tight sm:text-4xl">{value}</span>
        <span className="text-sm text-muted">{unit}</span>
      </p>
      <p className="mt-2 text-sm text-muted">{note}</p>
    </div>
  );
}

/** Each macro's share of calories as a donut, averaged over logged days. */
function MacroSplit({ summary }: { summary: Summary }) {
  const { average: avg } = summary.stats;
  const energy = MACROS.map((macro) => avg[macro.key] * macro.caloriesPerGram);
  const total = energy.reduce((sum, value) => sum + value, 0);
  const macros = Object.fromEntries(
    MACROS.map((macro, index) => [
      macro.key,
      {
        grams: avg[macro.key],
        calories: energy[index],
        percent: total > 0 ? Math.round((energy[index] / total) * 100) : 0,
      },
    ]),
  ) as Record<Macro, MacroShare>;

  return (
    <section aria-labelledby="macro-heading" className="animate-fade-up stagger-4 rounded-2xl border border-line bg-surface p-4 sm:p-6">
      <h2 id="macro-heading" className="font-display text-lg font-bold tracking-tight">
        Macro split
      </h2>
      <p className="text-sm text-muted">Share of calories, averaged over logged days</p>

      {/* Keyed by period, so the ring draws in again for each week, month or year. */}
      <MacroDonut
        key={`${summary.period}-${summary.start}`}
        macros={macros}
        centerValue={avg.calories}
        centerLabel="cal a day, avg"
        caption="Average macros per logged day"
        gramsHeader="Per day"
      />
    </section>
  );
}

function DailyTable({ summary }: { summary: Summary }) {
  const yearly = summary.period === "year";
  const rows: (Pick<DayTotals, "calories" | "protein" | "carbs" | "fat"> & { key: string; label: string; goal: string })[] =
    yearly
      ? summary.months!
          .filter((month) => month.daysLogged > 0)
          .map((month) => ({
            key: month.month,
            label: `${displayDate(`${month.month}-01`, { month: "long" })} (${month.daysLogged} ${month.daysLogged === 1 ? "day" : "days"})`,
            goal: `${month.daysWithinCalorieGoal} of ${month.daysLogged}`,
            ...month.average,
          }))
      : summary.days.map((day) => ({
          key: day.date,
          label: displayDate(day.date, { weekday: "short", day: "numeric", month: "short" }),
          goal: formatCalories(day.calorieGoal),
          ...day,
        }));

  return (
    <details className="group rounded-2xl border border-line bg-surface">
      <summary className="cursor-pointer list-none rounded-2xl px-4 py-3 text-sm font-semibold text-basil-ink hover:bg-paper sm:px-6">
        <span className="group-open:hidden">Show the numbers</span>
        <span className="hidden group-open:inline">Hide the numbers</span>
      </summary>
      <div className="animate-expand overflow-x-auto px-4 pb-4 sm:px-6">
        <table className="w-full min-w-[32rem] text-sm tabular-nums">
          <caption className="sr-only">
            {yearly ? "Averages per logged day for each month" : "Totals for each logged day"}
          </caption>
          <thead>
            <tr className="border-b border-line text-left text-muted">
              <th scope="col" className="py-2 font-medium">{yearly ? "Month" : "Day"}</th>
              <th scope="col" className="py-2 text-right font-medium">{yearly ? "Avg calories" : "Calories"}</th>
              <th scope="col" className="py-2 text-right font-medium">{yearly ? "Days within goal" : "Goal"}</th>
              <th scope="col" className="py-2 text-right font-medium">Protein</th>
              <th scope="col" className="py-2 text-right font-medium">Carbs</th>
              <th scope="col" className="py-2 text-right font-medium">Fat</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key} className="border-b border-line-soft last:border-b-0">
                <th scope="row" className="py-2 text-left font-medium">{row.label}</th>
                <td className="py-2 text-right">{formatCalories(row.calories)}</td>
                <td className="py-2 text-right text-muted">{row.goal}</td>
                <td className="py-2 text-right">{formatGrams(row.protein)}</td>
                <td className="py-2 text-right">{formatGrams(row.carbs)}</td>
                <td className="py-2 text-right">{formatGrams(row.fat)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

function Skeleton() {
  return (
    <div aria-hidden="true" className="mt-6 animate-pulse space-y-6">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 sm:gap-4">
        {[0, 1, 2, 3].map((index) => (
          <div key={index} className="h-32 rounded-2xl bg-line-soft" />
        ))}
      </div>
      <div className="h-80 rounded-2xl bg-line-soft" />
    </div>
  );
}

export default function Trends() {
  const [period, setPeriod] = useState<Period>("week");
  // null means "the period containing today", resolved in the browser's time zone.
  const [anchor, setAnchor] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  /** Bumped after editing a past day, to reload totals without dimming the page. */
  const [version, setVersion] = useState(0);
  /** A day to open for editing once its period loads (picked from the food log's date picker). */
  const [focusDate, setFocusDate] = useState<string | null>(null);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState<Failed | null>(null);

  const viewKey = `${period}|${anchor ?? "today"}`;
  const requestKey = `${viewKey}|${attempt}|${version}`;

  useEffect(() => {
    let cancelled = false;
    const date = anchor ?? localToday();
    fetch(`/api/summary?period=${period}&date=${date}`)
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error(String(response.status)))))
      .then((summary: Summary) => {
        if (!cancelled) setLoaded({ key: requestKey, view: viewKey, summary });
      })
      .catch(() => {
        if (!cancelled) setFailed({ key: requestKey, message: "Couldn’t load your trends. Check your connection and try again." });
      });
    return () => {
      cancelled = true;
    };
  }, [period, anchor, requestKey, viewKey]);

  const summary = loaded?.summary ?? null;
  // Only a new period dims the page; a refresh after an edit swaps the numbers in place.
  const loading = loaded?.view !== viewKey;
  const error = failed?.key === requestKey ? failed.message : null;

  // Only evaluated once data is in, which happens in the browser, so server and client renders agree.
  const today = summary ? localToday() : null;
  const isCurrent = summary !== null && today !== null && summary.start <= today && today <= summary.end;

  function changePeriod(next: Period) {
    setFocusDate(null);
    // Keep looking at the same time: the new period that contains the one on screen.
    if (summary && !isCurrent) setAnchor(summary.start);
    setPeriod(next);
  }

  /** From the year view: show one month, by day. */
  function openMonth(month: string) {
    const start = `${month}-01`;
    setFocusDate(null);
    setPeriod("month");
    setAnchor(today && periodRange("month", today).start === start ? null : start);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /** From the food log's date picker: show the period containing date, with that day open for editing. */
  function goToDate(date: string) {
    const shown: Period = period === "year" ? "month" : period;
    setPeriod(shown);
    setAnchor(today && periodRange(shown, today).start === periodRange(shown, date).start ? null : date);
    setFocusDate(date);
  }

  function step(direction: -1 | 1) {
    if (!summary) return;
    setFocusDate(null);
    const target = shiftPeriod(period, summary.start, direction);
    setAnchor(today && periodRange(period, today).start === periodRange(period, target).start ? null : target);
  }

  return (
    <>
      <AppHeader active="trends" streakRefresh={version} />

      <main className="mx-auto max-w-6xl px-4 pt-6 pb-24 sm:px-6 sm:pt-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">Trends</h1>
            {/* Keyed by the title, so stepping between periods slides the new one in. */}
            <p key={summary ? periodTitle(summary) : ""} className="animate-expand mt-1 text-muted">
              {summary ? periodTitle(summary) : " "}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div role="radiogroup" aria-label="Period" className="flex rounded-full border border-line bg-surface p-0.5">
              {PERIODS.map((option) => (
                <button
                  key={option}
                  type="button"
                  role="radio"
                  aria-checked={period === option}
                  onClick={() => changePeriod(option)}
                  className={`rounded-full px-3.5 py-1.5 text-sm font-semibold ${
                    period === option ? "bg-basil text-white" : "text-muted hover:text-ink"
                  }`}
                >
                  {PERIOD_LABELS[option]}
                </button>
              ))}
            </div>

            <div className="flex items-center rounded-full border border-line bg-surface p-0.5">
              <button
                type="button"
                onClick={() => step(-1)}
                disabled={!summary}
                className="rounded-full p-1.5 text-muted hover:bg-paper hover:text-ink disabled:opacity-40"
              >
                <ChevronLeftIcon className="h-5 w-5" />
                <span className="sr-only">Previous {period}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setFocusDate(null);
                  setAnchor(null);
                }}
                disabled={!summary || isCurrent}
                className="rounded-full px-2.5 py-1 text-sm font-semibold text-ink hover:bg-paper disabled:text-faint disabled:hover:bg-transparent"
              >
                {THIS_PERIOD[period]}
              </button>
              <button
                type="button"
                onClick={() => step(1)}
                disabled={!summary || isCurrent}
                className="rounded-full p-1.5 text-muted hover:bg-paper hover:text-ink disabled:opacity-40 disabled:hover:bg-transparent"
              >
                <ChevronRightIcon className="h-5 w-5" />
                <span className="sr-only">Next {period}</span>
              </button>
            </div>
          </div>
        </div>

        {error && (
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <ErrorNotice message={error} className="flex-1" />
            <button
              type="button"
              onClick={() => setAttempt((count) => count + 1)}
              className="rounded-xl border border-line bg-surface px-4 py-3 text-sm font-semibold hover:bg-paper"
            >
              Try again
            </button>
          </div>
        )}

        {!summary && !error && <Skeleton />}

        {summary && (
          // While the next period loads, keep the current one on screen, dimmed: no layout jump.
          <div
            aria-busy={loading}
            className={`mt-6 space-y-6 transition-opacity ${loading ? "pointer-events-none opacity-50" : ""}`}
          >
            <TrendsBody
              summary={summary}
              isCurrent={isCurrent}
              focusDate={focusDate}
              onOpenMonth={openMonth}
              onGoToDate={goToDate}
              onChanged={() => setVersion((count) => count + 1)}
            />
          </div>
        )}
      </main>
    </>
  );
}

function TrendsBody({
  summary,
  isCurrent,
  focusDate,
  onOpenMonth,
  onGoToDate,
  onChanged,
}: {
  summary: Summary;
  isCurrent: boolean;
  focusDate: string | null;
  onOpenMonth: (month: string) => void;
  onGoToDate: (date: string) => void;
  onChanged: () => void;
}) {
  const pastDays = useRef<PastDaysHandle>(null);
  const empty = summary.stats.daysLogged === 0;
  // A column opens its day in the food log, or its month from the year view.
  const selectColumn = (key: string) => (summary.period === "year" ? onOpenMonth(key) : pastDays.current?.openDay(key));

  // The food log keeps the same place in the tree whether or not the period is
  // empty, so removing a period's last entry doesn't reset it mid-edit.
  return (
    <>
      {empty ? <EmptyPeriod period={summary.period} isCurrent={isCurrent} /> : <TrendsCharts summary={summary} onSelectColumn={selectColumn} />}
      <PastDays
        key={`${summary.period}-${summary.start}`}
        ref={pastDays}
        summary={summary}
        initialOpen={focusDate}
        onOpenMonth={onOpenMonth}
        onGoToDate={onGoToDate}
        onChanged={onChanged}
      />
      {!empty && <DailyTable summary={summary} />}
    </>
  );
}

function EmptyPeriod({ period, isCurrent }: { period: Period; isCurrent: boolean }) {
  const noun = period;
  return (
      <div className="animate-fade-up rounded-2xl border border-line bg-surface px-6 py-14 text-center">
        <p className="font-display text-xl font-bold">Nothing logged this {noun}</p>
        <p className="mx-auto mt-2 max-w-sm text-muted">
          {isCurrent
            ? "Log what you eat on the Today page and your trends will build up here."
            : `There’s no food in your log for this ${noun}. Try another ${noun}, or add food to a day below.`}
        </p>
        {isCurrent && (
          <Link
            href="/"
            className="mt-5 inline-block rounded-xl bg-basil px-4 py-2.5 text-sm font-semibold text-white hover:bg-basil-dark"
          >
            Log food
          </Link>
        )}
      </div>
  );
}

function TrendsCharts({ summary, onSelectColumn: selectColumn }: { summary: Summary; onSelectColumn: (key: string) => void }) {
  const { stats } = summary;
  const slots = buildSlots(summary);
  const calorieGoals = fillGoals(slots, "calorieGoal");
  const proteinGoals = fillGoals(slots, "proteinGoal");
  const latest = summary.days[summary.days.length - 1];
  const loggedNote = `${stats.daysLogged} of ${summary.daysInPeriod} days logged`;
  const perWhat = summary.period === "year" ? "average per logged day, by month" : "per day";
  const selectHint = summary.period === "year" ? "Open this month" : "Show this day’s food";

  const calorieColumns: Column[] = slots.map((slot, index) => {
    const goal = slot.calorieGoal;
    const over = slot.calories !== null && goal !== null && slot.calories > goal;
    return {
      key: slot.key,
      tick: slot.tick,
      title: slot.title,
      value: slot.calories,
      goal: calorieGoals[index],
      barClass: over ? "bg-over" : "bg-ok",
      rows:
        slot.calories === null
          ? []
          : [
              { value: formatCalories(slot.calories), label: "cal" },
              { value: formatCalories(goal ?? 0), label: over ? "goal · over" : "goal · within" },
              ...(summary.period === "year" ? [{ value: String(slot.logged), label: slot.logged === 1 ? "day logged" : "days logged" }] : []),
            ],
    };
  });

  const proteinColumns: Column[] = slots.map((slot, index) => {
    const goal = slot.proteinGoal;
    const reached = slot.protein !== null && goal !== null && slot.protein >= goal;
    return {
      key: slot.key,
      tick: slot.tick,
      title: slot.title,
      value: slot.protein,
      goal: proteinGoals[index],
      barClass: "bg-protein",
      rows:
        slot.protein === null
          ? []
          : [
              { value: formatGrams(slot.protein), label: "protein" },
              { value: formatGrams(goal ?? 0), label: reached ? "goal · reached" : "goal · not reached" },
            ],
    };
  });

  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
        <StatTile
          label="Average calories"
          value={<AnimatedNumber value={stats.average.calories} format={formatCalories} />}
          unit="cal / day"
          note={`Goal ${formatCalories(latest.calorieGoal)}`}
        />
        <StatTile
          label="Average protein"
          value={<AnimatedNumber value={stats.average.protein} format={(value) => formatGrams(value).replace(" g", "")} />}
          unit="g / day"
          stagger="stagger-1"
          note={`Goal ${formatGrams(latest.proteinGoal)}`}
        />
        <StatTile
          label="Within calorie goal"
          value={<AnimatedNumber value={stats.daysWithinCalorieGoal} format={(value) => String(Math.round(value))} />}
          stagger="stagger-2"
          unit={`of ${stats.daysLogged} ${stats.daysLogged === 1 ? "day" : "days"}`}
          note={loggedNote}
        />
        <StatTile
          label="Protein goal reached"
          value={<AnimatedNumber value={stats.daysProteinGoalReached} format={(value) => String(Math.round(value))} />}
          stagger="stagger-3"
          unit={`of ${stats.daysLogged} ${stats.daysLogged === 1 ? "day" : "days"}`}
          note={loggedNote}
        />
      </div>

      <section aria-labelledby="calories-heading" className="animate-fade-up stagger-2 rounded-2xl border border-line bg-surface p-4 sm:p-6">
        <div className="mb-5 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
          <div>
            <h2 id="calories-heading" className="font-display text-lg font-bold tracking-tight">
              Calories
            </h2>
            <p className="text-sm text-muted">Eaten {perWhat}, against your goal</p>
          </div>
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted" aria-label="Legend">
            <li className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-ok" aria-hidden="true" /> Within goal
            </li>
            <li className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-over" aria-hidden="true" /> Over goal
            </li>
            <li className="flex items-center gap-1.5">
              <span className="h-0.5 w-4 bg-ink" aria-hidden="true" /> Goal
            </li>
          </ul>
        </div>
        <ColumnChart
          label={`Calories ${perWhat}`}
          columns={calorieColumns}
          formatTick={(value) => (value >= 10_000 ? `${value / 1000}K` : formatCalories(value))}
          onSelect={selectColumn}
          selectHint={selectHint}
        />
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section aria-labelledby="protein-heading" className="animate-fade-up stagger-3 rounded-2xl border border-line bg-surface p-4 sm:p-6">
          <div className="mb-5 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
            <div>
              <h2 id="protein-heading" className="font-display text-lg font-bold tracking-tight">
                Protein
              </h2>
              <p className="text-sm text-muted">Eaten {perWhat}, against your goal</p>
            </div>
            <p className="flex items-center gap-1.5 text-sm text-muted">
              <span className="h-0.5 w-4 bg-ink" aria-hidden="true" /> Goal
            </p>
          </div>
          <ColumnChart
            label={`Protein ${perWhat}`}
            columns={proteinColumns}
            formatTick={(value) => `${value} g`}
            onSelect={selectColumn}
            selectHint={selectHint}
          />
        </section>

        <MacroSplit summary={summary} />
      </div>
    </>
  );
}
