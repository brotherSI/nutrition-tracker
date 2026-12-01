import { PlusIcon, SparkleIcon, TrashIcon } from "@/components/icons";
import MacroLine from "@/components/MacroLine";
import StreakBadge from "@/components/StreakBadge";
import { formatCalories, sumTotals } from "@/lib/nutrition";
import { MEALS, MEAL_LABELS, type LogEntry, type Meal, type Streak } from "@/lib/types";

type Props = {
  entries: LogEntry[] | null;
  /** The logging streak; hidden until it loads (or if it fails to). */
  streak: Streak | null;
  removingIds: number[];
  onRemove: (entry: LogEntry) => void;
  onAddTo: (meal: Meal) => void;
};

function EntryCard({ entry, removing, onRemove }: { entry: LogEntry; removing: boolean; onRemove: Props["onRemove"] }) {
  return (
    <li
      className={`animate-entry-in flex items-start gap-3 rounded-xl border border-line-soft bg-paper/50 p-3 transition-opacity sm:p-3.5 ${
        removing ? "opacity-50" : ""
      }`}
    >
      <div className="min-w-0 flex-1">
        <p className="font-medium break-words">
          {entry.name}
          {entry.foodId.startsWith("ai-") && (
            <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-ink/5 px-2 py-0.5 align-[2px] text-xs font-medium text-muted">
              <SparkleIcon className="h-3 w-3" />
              AI estimate
            </span>
          )}
        </p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm text-muted">
          <span>{entry.servingSize || "1 serving"}</span>
          <MacroLine values={entry} />
        </p>
      </div>
      <p className="shrink-0 pt-0.5 font-semibold tabular-nums">
        {formatCalories(entry.calories)} <span className="text-sm font-normal text-muted">cal</span>
      </p>
      <button
        type="button"
        onClick={() => onRemove(entry)}
        disabled={removing}
        aria-label={`Remove ${entry.name}`}
        title="Remove"
        className="-mt-1 -mr-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-faint transition-colors hover:bg-over/10 hover:text-over disabled:opacity-50"
      >
        <TrashIcon className="h-4 w-4" />
      </button>
    </li>
  );
}

function LogSkeleton() {
  return (
    <div aria-hidden="true" className="animate-pulse space-y-6 p-4 sm:p-5">
      {[0, 1].map((group) => (
        <div key={group}>
          <div className="h-5 w-28 rounded bg-line-soft" />
          <div className="mt-3 h-20 rounded-xl bg-line-soft" />
        </div>
      ))}
    </div>
  );
}

export default function FoodLog({ entries, streak, removingIds, onRemove, onAddTo }: Props) {
  const count = entries?.length ?? 0;

  return (
    <section aria-labelledby="log-heading" aria-busy={entries === null} className="rounded-2xl border border-line bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 pt-5 sm:px-5">
        <h2 id="log-heading" className="font-display text-xl font-bold tracking-tight">
          Today&rsquo;s meals
        </h2>
        <div className="flex items-center gap-3">
          {count > 0 && (
            <p className="text-sm text-muted">
              {count} {count === 1 ? "item" : "items"}
            </p>
          )}
          {streak && <StreakBadge streak={streak} />}
        </div>
      </div>

      {entries?.length === 0 && (
        <p className="mx-4 mt-4 rounded-xl bg-basil-tint px-4 py-3 text-sm text-basil-ink sm:mx-5">
          Nothing logged today. Choose a meal, then add food from the list, describe it, or snap a photo.
        </p>
      )}

      {entries === null ? (
        <LogSkeleton />
      ) : (
        <div className="mt-2 divide-y divide-line-soft">
          {MEALS.map((meal) => {
            // Oldest first within a meal, so it reads in the order it was eaten.
            const items = entries.filter((entry) => entry.meal === meal).reverse();
            const subtotal = sumTotals(items).calories;
            return (
              <section key={meal} aria-labelledby={`meal-${meal}`} className="px-4 py-4 sm:px-5">
                <div className="flex min-h-9 items-center justify-between gap-3">
                  <h3 id={`meal-${meal}`} className="font-display text-base font-bold">
                    {MEAL_LABELS[meal]}
                    {items.length === 0 && <span className="ml-2 font-sans text-sm font-normal text-faint">Nothing yet</span>}
                  </h3>
                  {items.length > 0 ? (
                    <p className="text-sm font-semibold tabular-nums">
                      {formatCalories(subtotal)} <span className="font-normal text-muted">cal</span>
                    </p>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onAddTo(meal)}
                      aria-label={`Add food to ${MEAL_LABELS[meal]}`}
                      className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-semibold text-basil-ink transition-colors hover:bg-basil-tint hover:text-basil-ink"
                    >
                      <PlusIcon className="h-4 w-4" strokeWidth={2.5} />
                      Add
                    </button>
                  )}
                </div>

                {items.length > 0 && (
                  <ul className="mt-3 space-y-2">
                    {items.map((entry) => (
                      <EntryCard
                        key={entry.id}
                        entry={entry}
                        removing={removingIds.includes(entry.id)}
                        onRemove={onRemove}
                      />
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}
    </section>
  );
}
