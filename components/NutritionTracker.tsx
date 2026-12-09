"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import AddFoodPanel, { type AddFoodPanelHandle } from "@/components/AddFoodPanel";
import AppHeader from "@/components/AppHeader";
import Celebration, { type CelebrationMessage } from "@/components/Celebration";
import DailySummary from "@/components/DailySummary";
import FoodLog from "@/components/FoodLog";
import Toast, { type ToastAction, type ToastMessage } from "@/components/Toast";
import { localToday } from "@/lib/dates";
import { findFood } from "@/lib/foods";
import { restoreEntry } from "@/lib/log-client";
import { mealForNow, sumTotals } from "@/lib/nutrition";
import { STREAK_MILESTONES } from "@/lib/streaks";
import {
  MEAL_LABELS,
  type AiSource,
  type GoalKind,
  type Goals,
  type LogEntry,
  type Meal,
  type NutritionItem,
  type Streak,
} from "@/lib/types";

type GoalsResponse = { goal: number; proteinGoal: number };

/**
 * Records that a milestone was celebrated, so a reload or removing and re-adding
 * food doesn't repeat it. Returns false if it was already celebrated.
 */
function markCelebrated(key: string): boolean {
  try {
    if (localStorage.getItem("streak-celebrated") === key) return false;
    localStorage.setItem("streak-celebrated", key);
  } catch {
    // Storage blocked: celebrate anyway.
  }
  return true;
}

function foodCount(count: number): string {
  return `${count} ${count === 1 ? "food" : "foods"}`;
}

export default function NutritionTracker() {
  const [date, setDate] = useState<string | null>(null);
  const [entries, setEntries] = useState<LogEntry[] | null>(null);
  const [goals, setGoals] = useState<Goals | null>(null);
  const [meal, setMeal] = useState<Meal>("snack");
  const [removingIds, setRemovingIds] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [streak, setStreak] = useState<Streak | null>(null);
  const [celebration, setCelebration] = useState<CelebrationMessage | null>(null);
  const latestLoad = useRef(0);
  const latestStreaks = useRef(0);
  const loadedDate = useRef<string | null>(null);
  const addPanel = useRef<AddFoodPanelHandle>(null);

  const notify = useCallback(
    (text: string, action?: ToastAction) => setToast((current) => ({ text, action, id: (current?.id ?? 0) + 1 })),
    [],
  );
  const dismissToast = useCallback(() => setToast(null), []);

  /**
   * The streak is extra: if it fails to load, the badge just stays hidden.
   * After an add (celebrate), reaching a milestone today shows confetti once.
   */
  const loadStreaks = useCallback((today: string, celebrate: boolean) => {
    const loadId = ++latestStreaks.current;
    fetch(`/api/streaks?date=${today}`)
      .then((response) => (response.ok ? response.json() : Promise.reject()))
      .then((data: Streak) => {
        if (loadId !== latestStreaks.current) return;
        setStreak(data);
        const milestone = STREAK_MILESTONES[data.current];
        if (celebrate && data.today === "done" && milestone && markCelebrated(`${today}:${data.current}`)) {
          setCelebration((current) => ({ ...milestone, id: (current?.id ?? 0) + 1 }));
        }
      })
      .catch(() => {});
  }, []);

  const load = useCallback(async (celebrate = false) => {
    const loadId = ++latestLoad.current;
    const today = localToday();
    const response = await fetch(`/api/log?date=${today}`);
    if (!response.ok) throw new Error(`Load failed with status ${response.status}`);
    const data: { entries: LogEntry[] } = await response.json();
    // A slower, older response must not overwrite a newer one.
    if (loadId !== latestLoad.current) return;
    // On first load and when a new day starts, guess the meal from the browser's clock.
    if (loadedDate.current !== today) {
      loadedDate.current = today;
      setMeal(mealForNow());
    }
    setDate(today);
    setEntries(data.entries);
    loadStreaks(today, celebrate);
  }, [loadStreaks]);

  useEffect(() => {
    const refresh = () => {
      load().catch(() => setError("Couldn’t load today’s log. Refresh the page to try again."));
    };
    refresh();

    // Picks up the new day when the tab is reopened after midnight.
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [load]);

  useEffect(() => {
    fetch("/api/goal")
      .then((response) => (response.ok ? response.json() : Promise.reject()))
      .then((data: GoalsResponse) => setGoals({ calories: data.goal, protein: data.proteinGoal }))
      .catch(() => setError("Couldn’t load your daily goals. Refresh the page to try again."));
  }, []);

  /** Saves one goal. Returns an error message to show, or null on success. */
  async function saveGoal(kind: GoalKind, next: number): Promise<string | null> {
    try {
      const response = await fetch("/api/goal", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [kind === "calories" ? "goal" : "proteinGoal"]: next, date: localToday() }),
      });
      const data: Partial<GoalsResponse> & { error?: string } = await response.json().catch(() => ({}));
      if (!response.ok || data.goal === undefined || data.proteinGoal === undefined) {
        return data.error ?? "Couldn’t save your goal. Please try again.";
      }
      setGoals({ calories: data.goal, protein: data.proteinGoal });
      notify(kind === "calories" ? "Calorie goal updated." : "Protein goal updated.");
      return null;
    } catch {
      return "Couldn’t save your goal. Check your connection and try again.";
    }
  }

  async function addFood(foodId: string): Promise<boolean> {
    setError(null);
    try {
      const response = await fetch("/api/log", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ foodId, meal, date: localToday() }),
      });
      if (!response.ok) throw new Error(`Add failed with status ${response.status}`);
    } catch {
      setError("Couldn’t add that food. Please try again.");
      return false;
    }
    notify(`Added ${findFood(foodId)?.name ?? "food"} to ${MEAL_LABELS[meal]}.`);
    await load(true).catch(() => setError("Saved, but couldn’t refresh the log. Refresh the page to see it."));
    return true;
  }

  /** Saves confirmed AI items. Returns false only if nothing was saved, so the review can offer a retry. */
  async function addItems(items: NutritionItem[], source: AiSource): Promise<boolean> {
    setError(null);
    try {
      const response = await fetch("/api/log", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date: localToday(), meal, source, items }),
      });
      if (!response.ok) throw new Error(`Add failed with status ${response.status}`);
    } catch {
      return false;
    }
    notify(`Added ${foodCount(items.length)} to ${MEAL_LABELS[meal]}.`);
    // The items are saved at this point; a failed refresh must not invite a duplicate retry.
    await load(true).catch(() => setError("Saved, but couldn’t refresh the log. Refresh the page to see it."));
    return true;
  }

  async function removeEntry(entry: LogEntry) {
    setError(null);
    setRemovingIds((ids) => [...ids, entry.id]);
    try {
      const response = await fetch(`/api/log/${entry.id}`, { method: "DELETE" });
      if (!response.ok) throw new Error(`Remove failed with status ${response.status}`);
      notify(`Removed ${entry.name}.`, { label: "Undo", onAction: () => undoRemove(entry) });
      await load();
    } catch {
      setError("Couldn’t remove that entry. Please try again.");
    } finally {
      setRemovingIds((ids) => ids.filter((other) => other !== entry.id));
    }
  }

  /** Puts a removed entry back in the same place (same id, so the same order). */
  async function undoRemove(entry: LogEntry) {
    setError(null);
    try {
      await restoreEntry(entry);
    } catch {
      setError(`Couldn’t put ${entry.name} back. Please add it again.`);
      return;
    }
    notify(`Restored ${entry.name}.`);
    await load().catch(() => setError("Restored, but couldn’t refresh the log. Refresh the page to see it."));
  }

  /** From an empty meal in the log: pick that meal and bring the add panel into view. */
  function startAdding(target: Meal) {
    setMeal(target);
    addPanel.current?.focus();
  }

  const totals = entries ? sumTotals(entries) : null;

  return (
    <>
      <AppHeader
        active="today"
        date={date}
        calories={totals?.calories ?? null}
        goal={goals?.calories ?? null}
        streak={streak}
      />

      <main className="mx-auto max-w-6xl px-4 pt-6 pb-24 sm:px-6 sm:pt-8">
        <DailySummary totals={totals} goals={goals} onSaveGoal={saveGoal} />

        {error && (
          <p role="alert" className="animate-expand mt-4 rounded-xl border border-over/20 bg-over/5 px-4 py-3 text-sm text-over">
            {error}
          </p>
        )}

        <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
          <AddFoodPanel
            ref={addPanel}
            meal={meal}
            onMealChange={setMeal}
            onQuickAdd={addFood}
            onAddItems={addItems}
          />
          <FoodLog entries={entries} removingIds={removingIds} onRemove={removeEntry} onAddTo={startAdding} />
        </div>
      </main>

      <Toast message={toast} onDismiss={dismissToast} />
      <Celebration message={celebration} onDone={() => setCelebration(null)} />
    </>
  );
}
