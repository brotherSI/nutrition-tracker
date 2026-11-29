import Link from "next/link";
import { LogoMark } from "@/components/icons";
import { displayDate } from "@/lib/dates";
import { STATUS_BAR, goalStatus } from "@/lib/nutrition";

type Props = {
  active: "today" | "trends";
  /** Today's date, shown under the name. Omitted on pages that aren't about today. */
  date?: string | null;
  calories?: number | null;
  goal?: number | null;
};

const LINKS = [
  { key: "today", href: "/", label: "Today" },
  { key: "trends", href: "/trends", label: "Trends" },
] as const;

export default function AppHeader({ active, date = null, calories = null, goal = null }: Props) {
  const progress = calories !== null && goal ? Math.min(calories / goal, 1) : 0;

  return (
    <header className="sticky top-0 z-20 border-b border-line bg-paper/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-4 sm:h-16 sm:gap-3 sm:px-6">
        <Link href="/" className="flex min-w-0 items-center gap-2 rounded-lg sm:gap-2.5">
          <LogoMark className="h-7 w-7 shrink-0 text-basil sm:h-8 sm:w-8" />
          <span className="min-w-0 leading-tight">
            <span className="block truncate font-display text-sm font-bold tracking-tight min-[400px]:text-base sm:text-xl">
              Siya’s Nutrition Tracker
            </span>
            {date && (
              <time dateTime={date} className="block text-xs font-medium text-muted sm:hidden">
                {displayDate(date, { weekday: "short", day: "numeric", month: "short" })}
              </time>
            )}
          </span>
        </Link>

        <div className="flex items-center gap-4">
          {date && (
            <time dateTime={date} className="hidden text-sm font-medium text-muted sm:inline">
              {displayDate(date, { weekday: "long", day: "numeric", month: "long" })}
            </time>
          )}
          <nav aria-label="Main" className="flex rounded-full border border-line bg-surface p-0.5">
            {LINKS.map((link) => (
              <Link
                key={link.key}
                href={link.href}
                aria-current={active === link.key ? "page" : undefined}
                className={`rounded-full px-2.5 py-1 text-[13px] font-semibold sm:px-3.5 sm:text-sm ${
                  active === link.key ? "bg-basil text-white" : "text-muted hover:text-ink"
                }`}
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </div>
      </div>

      {/* Mirrors the goal bar in the summary, so progress stays visible while scrolling. */}
      {calories !== null && goal && (
        <div aria-hidden="true" className="absolute inset-x-0 -bottom-px h-[3px]">
          <div
            className={`h-full transition-[width] duration-500 ease-out ${STATUS_BAR[goalStatus(calories, goal)]}`}
            style={{ width: `${progress * 100}%` }}
          />
        </div>
      )}
    </header>
  );
}
