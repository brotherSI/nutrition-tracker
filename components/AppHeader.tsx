import { LogoMark } from "@/components/icons";
import { STATUS_BAR, goalStatus } from "@/lib/nutrition";

type Props = {
  date: string | null;
  calories: number | null;
  goal: number | null;
};

function parseDate(date: string): Date {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export default function AppHeader({ date, calories, goal }: Props) {
  const day = date ? parseDate(date) : null;
  const progress = calories !== null && goal ? Math.min(calories / goal, 1) : 0;

  return (
    <header className="sticky top-0 z-20 border-b border-line bg-paper/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:h-16 sm:px-6">
        <div className="flex items-center gap-2.5">
          <LogoMark className="h-8 w-8 text-basil" />
          <span className="font-display text-lg font-bold tracking-tight sm:text-xl">Nutrition Tracker</span>
        </div>
        {day && (
          <time dateTime={date!} className="text-sm font-medium text-muted">
            <span className="sm:hidden">
              {day.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}
            </span>
            <span className="hidden sm:inline">
              {day.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}
            </span>
          </time>
        )}
      </div>

      {/* Mirrors the goal bar in the summary, so progress stays visible while scrolling. */}
      <div aria-hidden="true" className="absolute inset-x-0 -bottom-px h-[3px]">
        <div
          className={`h-full transition-[width] duration-500 ease-out ${
            calories !== null && goal ? STATUS_BAR[goalStatus(calories, goal)] : ""
          }`}
          style={{ width: `${progress * 100}%` }}
        />
      </div>
    </header>
  );
}
