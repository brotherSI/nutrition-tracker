"use client";

import { useCallback, useEffect, useImperativeHandle, useState, type FormEvent, type Ref } from "react";
import AddFoodPanel from "@/components/AddFoodPanel";
import { ChevronRightIcon, PencilIcon, PlusIcon, SparkleIcon, TrashIcon } from "@/components/icons";
import MacroLine from "@/components/MacroLine";
import Toast, { type ToastAction, type ToastMessage } from "@/components/Toast";
import { displayDate, isValidDate, localToday } from "@/lib/dates";
import { findFood } from "@/lib/foods";
import { restoreEntry } from "@/lib/log-client";
import { formatCalories, formatGrams, sumTotals } from "@/lib/nutrition";
import { MEALS, MEAL_LABELS, type AiSource, type LogEntry, type Meal, type NutritionItem, type Summary } from "@/lib/types";

export type PastDaysHandle = {
  /** Expands a day (week and month views) and scrolls it into view. */
  openDay: (date: string) => void;
};

type DayState = { status: "loading" } | { status: "error" } | { status: "loaded"; entries: LogEntry[] };

type Props = {
  summary: Summary;
  /** Year view: switches Trends to the given month (YYYY-MM). */
  onOpenMonth: (month: string) => void;
  /** Shows the period containing a date outside this one, with that day open for editing. */
  onGoToDate: (date: string) => void;
  /** Called after any change, so Trends reloads its totals and charts. */
  onChanged: () => void;
  /** A day to open for editing as soon as this mounts (after onGoToDate). */
  initialOpen?: string | null;
  ref?: Ref<PastDaysHandle>;
};

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
const shortDay = (date: string) => displayDate(date, { weekday: "short", day: "numeric", month: "short" });

async function send(url: string, init: RequestInit): Promise<void> {
  const response = await fetch(url, init);
  if (!response.ok) throw new Error(String(response.status));
}

function json(method: string, body: unknown): RequestInit {
  return { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
}

type EntryActions = {
  busyIds: number[];
  onMove: (entry: LogEntry, meal: Meal) => void;
  onRemove: (entry: LogEntry) => void;
};

/** One day's foods, grouped by meal like the Today log. With `actions`, each entry can be moved or removed. */
function DayEntries({ entries, actions }: { entries: LogEntry[]; actions: EntryActions | null }) {
  if (entries.length === 0) {
    return (
      <p className="text-sm text-muted">
        {actions ? "Nothing logged on this day yet. Use Add food below." : "Nothing is logged for this day any more."}
      </p>
    );
  }
  return (
    <div className="space-y-4">
      {MEALS.map((meal) => {
        // Oldest first within a meal, so it reads in the order it was eaten.
        const items = entries.filter((entry) => entry.meal === meal).reverse();
        if (items.length === 0) return null;
        return (
          <section key={meal} aria-label={MEAL_LABELS[meal]}>
            <div className="flex items-baseline justify-between gap-3 border-b border-line-soft pb-1">
              <h4 className="font-display text-sm font-bold">{MEAL_LABELS[meal]}</h4>
              <p className="text-sm font-semibold tabular-nums">
                {formatCalories(sumTotals(items).calories)} <span className="font-normal text-muted">cal</span>
              </p>
            </div>
            <ul className="divide-y divide-line-soft">
              {items.map((entry) => {
                const busy = actions?.busyIds.includes(entry.id) ?? false;
                return (
                  <li key={entry.id} className={`flex flex-wrap items-start gap-x-3 gap-y-2 py-2 ${busy ? "opacity-50" : ""}`}>
                    <div className="min-w-0 flex-1 basis-48">
                      <p className="text-sm font-medium break-words">
                        {entry.name}
                        {entry.foodId.startsWith("ai-") && (
                          <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-ink/5 px-2 py-0.5 align-[1px] text-xs font-medium text-muted">
                            <SparkleIcon className="h-3 w-3" />
                            AI estimate
                          </span>
                        )}
                      </p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted">
                        <span>{entry.servingSize || "1 serving"}</span>
                        <MacroLine values={entry} />
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <p className="text-sm font-semibold tabular-nums">
                        {formatCalories(entry.calories)} <span className="font-normal text-muted">cal</span>
                      </p>
                      {actions && (
                        <>
                          <label htmlFor={`meal-${entry.id}`} className="sr-only">
                            Meal for {entry.name}
                          </label>
                          <select
                            id={`meal-${entry.id}`}
                            value={entry.meal}
                            disabled={busy}
                            onChange={(event) => actions.onMove(entry, event.target.value as Meal)}
                            className="rounded-lg border border-line bg-surface px-2 py-1.5 text-sm"
                          >
                            {MEALS.map((option) => (
                              <option key={option} value={option}>
                                {MEAL_LABELS[option]}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => actions.onRemove(entry)}
                            disabled={busy}
                            aria-label={`Remove ${entry.name}`}
                            title="Remove"
                            className="flex h-9 w-9 items-center justify-center rounded-lg text-faint hover:bg-over/10 hover:text-over disabled:opacity-50"
                          >
                            <TrashIcon className="h-4 w-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

/**
 * The food behind the charts. Week and month list every logged day, newest
 * first; expanding one loads its entries, and "Edit day" lets the user move,
 * remove or add food. Year lists the logged months, each opening that month.
 */
export default function PastDays({ summary, onOpenMonth, onGoToDate, onChanged, initialOpen = null, ref }: Props) {
  const inPeriod = (date: string) => summary.start <= date && date <= summary.end;
  const startOpen = initialOpen && inPeriod(initialOpen) ? initialOpen : null;

  const [open, setOpen] = useState<string[]>(startOpen ? [startOpen] : []);
  const [days, setDays] = useState<Record<string, DayState>>(startOpen ? { [startOpen]: { status: "loading" } } : {});
  /** Days shown even without food logged: opened from the date picker, or being edited. */
  const [extraDays, setExtraDays] = useState<string[]>(startOpen ? [startOpen] : []);
  const [editing, setEditing] = useState<string | null>(startOpen);
  const [adding, setAdding] = useState(startOpen !== null);
  const [addMeal, setAddMeal] = useState<Meal>("breakfast");
  const [busyIds, setBusyIds] = useState<number[]>([]);
  const [dayError, setDayError] = useState<{ date: string; message: string } | null>(null);
  const [pickDate, setPickDate] = useState("");
  const [pickError, setPickError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const notify = (text: string, action?: ToastAction) => setToast((current) => ({ text, action, id: (current?.id ?? 0) + 1 }));
  const dismissToast = useCallback(() => setToast(null), []);

  /** Fetches a day and replaces what's shown. The server is the source of truth after every change. */
  const fetchDay = useCallback((date: string) => {
    return fetch(`/api/log?date=${date}`)
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error(String(response.status)))))
      .then((data: { entries: LogEntry[] }) => setDays((current) => ({ ...current, [date]: { status: "loaded", entries: data.entries } })))
      .catch(() => setDays((current) => (current[date]?.status === "loaded" ? current : { ...current, [date]: { status: "error" } })));
  }, []);

  // A day opened from another period starts in "loading" (above); fetch it once.
  useEffect(() => {
    if (startOpen) fetchDay(startOpen);
    // Only on mount: later opens go through expand().
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function load(date: string) {
    setDays((current) => ({ ...current, [date]: { status: "loading" } }));
    fetchDay(date);
  }

  function expand(date: string) {
    setOpen((current) => (current.includes(date) ? current : [...current, date]));
    // Load once; a failed load is retried with its own button.
    if (!days[date]) load(date);
  }

  function toggle(date: string) {
    if (open.includes(date)) {
      setOpen((current) => current.filter((other) => other !== date));
      if (editing === date) setEditing(null);
    } else expand(date);
  }

  function startEditing(date: string) {
    // Keep the row on screen even if its last entry is removed.
    setExtraDays((current) => (current.includes(date) ? current : [...current, date]));
    setEditing(date);
    setAdding(false);
    setDayError(null);
  }

  function reveal(date: string) {
    requestAnimationFrame(() => {
      const button = document.getElementById(`day-${date}`);
      button?.scrollIntoView({ behavior: "smooth", block: "center" });
      button?.focus({ preventScroll: true });
    });
  }

  useImperativeHandle(ref, () => ({
    openDay(date: string) {
      expand(date);
      reveal(date);
    },
  }));

  /** After a change: reload the day, then the totals and charts. */
  async function changed(date: string) {
    await fetchDay(date);
    onChanged();
  }

  async function quickAdd(date: string, foodId: string): Promise<boolean> {
    setDayError(null);
    try {
      await send("/api/log", json("POST", { date, meal: addMeal, foodId }));
    } catch {
      setDayError({ date, message: "Couldn’t add that food. Please try again." });
      return false;
    }
    notify(`Added ${findFood(foodId)?.name ?? "food"} to ${MEAL_LABELS[addMeal]} on ${shortDay(date)}.`);
    await changed(date);
    return true;
  }

  /** Returns false only if nothing was saved, so the AI review can offer a retry. */
  async function addItems(date: string, items: NutritionItem[], source: AiSource): Promise<boolean> {
    setDayError(null);
    try {
      await send("/api/log", json("POST", { date, meal: addMeal, source, items }));
    } catch {
      return false;
    }
    notify(`Added ${plural(items.length, "food", "foods")} to ${MEAL_LABELS[addMeal]} on ${shortDay(date)}.`);
    await changed(date);
    return true;
  }

  async function withEntry(entry: LogEntry, action: () => Promise<void>, onSuccess: () => void, failure: string) {
    setDayError(null);
    setBusyIds((ids) => [...ids, entry.id]);
    try {
      await action();
      onSuccess();
      await changed(entry.date);
    } catch {
      setDayError({ date: entry.date, message: failure });
    } finally {
      setBusyIds((ids) => ids.filter((id) => id !== entry.id));
    }
  }

  const moveEntry = (entry: LogEntry, meal: Meal) =>
    withEntry(
      entry,
      () => send(`/api/log/${entry.id}`, json("PATCH", { meal })),
      () => notify(`Moved ${entry.name} to ${MEAL_LABELS[meal]}.`),
      "Couldn’t move that entry. Please try again.",
    );

  const removeEntry = (entry: LogEntry) =>
    withEntry(
      entry,
      () => send(`/api/log/${entry.id}`, { method: "DELETE" }),
      () => notify(`Removed ${entry.name} from ${shortDay(entry.date)}.`, { label: "Undo", onAction: () => undoRemove(entry) }),
      "Couldn’t remove that entry. Please try again.",
    );

  /** Puts a removed entry back in the same place (same id, so the same order). */
  async function undoRemove(entry: LogEntry) {
    setDayError(null);
    try {
      await restoreEntry(entry);
    } catch {
      setDayError({ date: entry.date, message: `Couldn’t put ${entry.name} back. Please add it again.` });
      return;
    }
    notify(`Restored ${entry.name} to ${shortDay(entry.date)}.`);
    await changed(entry.date);
  }

  function openPicked(event: FormEvent) {
    event.preventDefault();
    const today = localToday();
    if (!isValidDate(pickDate)) return setPickError("Choose a date.");
    if (pickDate > today) return setPickError("You can only log food for today or earlier.");
    setPickError(null);
    if (!inPeriod(pickDate)) return onGoToDate(pickDate);
    expand(pickDate);
    startEditing(pickDate);
    setAdding(true);
    reveal(pickDate);
  }

  const toastElement = <Toast message={toast} onDismiss={dismissToast} />;

  if (summary.period === "year") {
    const months = summary.months!.filter((month) => month.daysLogged > 0).reverse();
    return (
      <section aria-labelledby="history-heading" className="rounded-2xl border border-line bg-surface">
        <div className="px-4 pt-5 sm:px-6">
          <h2 id="history-heading" className="font-display text-lg font-bold tracking-tight">
            Food log by month
          </h2>
          <p className="text-sm text-muted">Open a month to see, edit or add to each day.</p>
        </div>
        {months.length > 0 ? (
          <ul className="mt-3 divide-y divide-line-soft border-t border-line-soft">
            {months.map((month) => (
              <li key={month.month}>
                <button
                  type="button"
                  onClick={() => onOpenMonth(month.month)}
                  className="group flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-paper sm:px-6"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">
                      {displayDate(`${month.month}-01`, { month: "long", year: "numeric" })}
                    </span>
                    <span className="block text-sm text-muted">
                      {plural(month.daysLogged, "day", "days")} logged · {month.daysWithinCalorieGoal} within calorie goal
                    </span>
                  </span>
                  <span className="text-right text-sm tabular-nums">
                    <span className="block font-semibold">{formatCalories(month.average.calories)} cal</span>
                    <span className="block text-muted">a day on average</span>
                  </span>
                  <ChevronRightIcon className="h-5 w-5 shrink-0 text-faint transition-transform group-hover:translate-x-0.5" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="h-4" />
        )}
        <DatePicker value={pickDate} onChange={setPickDate} error={pickError} onSubmit={openPicked} />
        {toastElement}
      </section>
    );
  }

  const logged = new Map(summary.days.map((day) => [day.date, day]));
  const dates = [...new Set([...logged.keys(), ...extraDays.filter(inPeriod)])].sort().reverse();

  return (
    <section aria-labelledby="history-heading" className="rounded-2xl border border-line bg-surface">
      <div className="px-4 pt-5 sm:px-6">
        <h2 id="history-heading" className="font-display text-lg font-bold tracking-tight">
          Food log
        </h2>
        <p className="text-sm text-muted">
          {plural(logged.size, "day", "days")} logged this {summary.period}. Open a day, or click a column in the charts,
          to see what you ate and edit it.
        </p>
      </div>

      {dates.length > 0 && (
        <ul className="mt-3 divide-y divide-line-soft border-t border-line-soft">
          {dates.map((date) => {
            const day = logged.get(date);
            const isOpen = open.includes(date);
            const isEditing = editing === date;
            const state = days[date];
            const over = day ? day.calories > day.calorieGoal : false;
            const panelId = `day-panel-${date}`;
            return (
              <li key={date}>
                <button
                  id={`day-${date}`}
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => toggle(date)}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-paper sm:px-6"
                >
                  <ChevronRightIcon className={`h-5 w-5 shrink-0 text-faint transition-transform ${isOpen ? "rotate-90" : ""}`} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">
                      {displayDate(date, { weekday: "long", day: "numeric", month: "long" })}
                    </span>
                    <span className="block text-sm text-muted">
                      {day
                        ? `${plural(day.entries, "item", "items")} · P ${formatGrams(day.protein)} · C ${formatGrams(day.carbs)} · F ${formatGrams(day.fat)}`
                        : "Nothing logged"}
                    </span>
                  </span>
                  {day && (
                    <span className="text-right text-sm tabular-nums">
                      <span className="block font-semibold">{formatCalories(day.calories)} cal</span>
                      {/* Text, not just colour, says whether the day was within goal. */}
                      <span className={`block ${over ? "text-over" : "text-ok-ink"}`}>
                        {over ? "Over" : "Within"} {formatCalories(day.calorieGoal)}
                      </span>
                    </span>
                  )}
                </button>

                {isOpen && (
                  // Indented under the chevron from sm up; full width on phones so the add panel fits.
                  <div id={panelId} className="animate-expand px-4 pb-4 sm:px-6 sm:pl-14">
                    {(!state || state.status === "loading") && (
                      <div aria-hidden="true" className="animate-pulse space-y-2">
                        <div className="h-4 w-24 rounded bg-line-soft" />
                        <div className="h-10 rounded-lg bg-line-soft" />
                        <div className="h-10 rounded-lg bg-line-soft" />
                      </div>
                    )}
                    {state?.status === "error" && (
                      <p role="alert" className="flex flex-wrap items-center gap-3 text-sm text-over">
                        Couldn’t load this day’s food.
                        <button
                          type="button"
                          onClick={() => load(date)}
                          className="rounded-lg border border-line px-3 py-1 font-semibold text-ink hover:bg-paper"
                        >
                          Try again
                        </button>
                      </p>
                    )}
                    {state?.status === "loaded" && (
                      <>
                        <DayEntries
                          entries={state.entries}
                          actions={isEditing ? { busyIds, onMove: moveEntry, onRemove: removeEntry } : null}
                        />

                        {dayError?.date === date && (
                          <p role="alert" className="animate-expand mt-3 rounded-xl border border-over/20 bg-over/5 px-4 py-3 text-sm text-over">
                            {dayError.message}
                          </p>
                        )}

                        <div className="mt-3 flex flex-wrap gap-2">
                          {isEditing ? (
                            <>
                              {!adding && (
                                <button
                                  type="button"
                                  onClick={() => setAdding(true)}
                                  className="flex items-center gap-1.5 rounded-lg bg-basil px-3.5 py-2 text-sm font-semibold text-white hover:bg-basil-dark"
                                >
                                  <PlusIcon className="h-4 w-4" strokeWidth={2.5} />
                                  Add food
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setEditing(null);
                                  setAdding(false);
                                }}
                                className="rounded-lg border border-line px-3.5 py-2 text-sm font-semibold hover:bg-paper"
                              >
                                Done editing
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => startEditing(date)}
                              className="flex items-center gap-1.5 rounded-lg border border-line px-3.5 py-2 text-sm font-semibold hover:bg-paper"
                            >
                              <PencilIcon className="h-4 w-4" />
                              Edit day
                            </button>
                          )}
                        </div>

                        {isEditing && adding && (
                          <div className="animate-fade-up mt-4">
                            <p className="mb-2 text-sm text-muted">
                              Adding to <strong className="text-ink">{shortDay(date)}</strong>
                            </p>
                            <AddFoodPanel
                              meal={addMeal}
                              onMealChange={setAddMeal}
                              onQuickAdd={(foodId) => quickAdd(date, foodId)}
                              onAddItems={(items, source) => addItems(date, items, source)}
                            />
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <DatePicker value={pickDate} onChange={setPickDate} error={pickError} onSubmit={openPicked} />
      {toastElement}
    </section>
  );
}

/** For days with nothing logged (no chart column to click): pick any date up to today. */
function DatePicker({
  value,
  onChange,
  error,
  onSubmit,
}: {
  value: string;
  onChange: (value: string) => void;
  error: string | null;
  onSubmit: (event: FormEvent) => void;
}) {
  return (
    <form onSubmit={onSubmit} noValidate className="border-t border-line-soft px-4 py-4 sm:px-6">
      <label htmlFor="past-day-date" className="text-sm font-semibold">
        Add food to another day
      </label>
      <div className="mt-1.5 flex flex-wrap items-center gap-2">
        <input
          id="past-day-date"
          type="date"
          max={localToday()}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "past-day-date-error" : undefined}
          className="rounded-lg border border-line bg-surface px-3 py-2 text-base focus:border-basil aria-[invalid=true]:border-over"
        />
        <button type="submit" className="rounded-lg border border-line px-3.5 py-2 text-sm font-semibold hover:bg-paper">
          Open day
        </button>
      </div>
      {error && (
        <p id="past-day-date-error" className="mt-1.5 text-sm text-over">
          {error}
        </p>
      )}
    </form>
  );
}
