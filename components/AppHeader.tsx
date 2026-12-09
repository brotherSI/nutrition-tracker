import Link from "next/link";
import { LogoMark } from "@/components/icons";
import HeaderStreak from "@/components/HeaderStreak";
import ThemeToggle from "@/components/ThemeToggle";
import { displayDate } from "@/lib/dates";
import { STATUS_BAR, goalStatus } from "@/lib/nutrition";
import type { Streak } from "@/lib/types";

type Props = {
  active: "today" | "trends" | "profile";
  /** Today's date, shown under the name. Omitted on pages that aren't about today. */
  date?: string | null;
  calories?: number | null;
  goal?: number | null;
  /** The logging streak, if the page already has it (Today). Otherwise the header loads it. */
  streak?: Streak | null;
  /** Bump to reload a streak the header loads itself. */
  streakRefresh?: number;
};

const LINKS = [
  { key: "today", href: "/", label: "Today" },
  { key: "trends", href: "/trends", label: "Trends" },
  { key: "profile", href: "/profile", label: "Profile" },
] as const;

/** Today / Trends / Profile. `wide` stretches the tabs to fill the row (the phone layout). */
function MainNav({ active, wide, className }: { active: Props["active"]; wide: boolean; className: string }) {
  return (
    <nav aria-label="Main" className={`rounded-full border border-line bg-surface p-0.5 ${className}`}>
      {LINKS.map((link) => (
        <Link
          key={link.key}
          href={link.href}
          aria-current={active === link.key ? "page" : undefined}
          className={`rounded-full px-3.5 py-1 text-center text-sm font-semibold ${wide ? "flex-1 py-1.5" : ""} ${
            active === link.key ? "bg-basil text-white" : "text-muted hover:text-ink"
          }`}
        >
          {link.label}
        </Link>
      ))}
    </nav>
  );
}

/**
 * The sticky bar. From md up it's one row: name, date, nav, theme toggle,
 * streak. Below md (phones, small tablets) it has two rows, so the streak
 * keeps its full label: name, toggle and streak on top, the nav full width
 * underneath. The long date sits beside the nav only from lg; below that a
 * short date goes under the name.
 */
export default function AppHeader({ active, date = null, calories = null, goal = null, streak, streakRefresh }: Props) {
  const progress = calories !== null && goal ? Math.min(calories / goal, 1) : 0;

  return (
    <header className="sticky top-0 z-20 border-b border-line bg-paper/90 backdrop-blur-md">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex h-14 items-center justify-between gap-3 sm:h-16">
          <Link href="/" className="group flex min-w-0 items-center gap-2.5 rounded-lg">
            <LogoMark className="h-8 w-8 shrink-0 text-basil transition-transform duration-300 group-hover:-rotate-12" />
            <span className="min-w-0 leading-tight">
              <span className="block truncate font-display text-base font-bold tracking-tight sm:text-xl">
                Nutrition Tracker
              </span>
              {date && (
                <time dateTime={date} className="block truncate text-xs font-medium text-muted lg:hidden">
                  {displayDate(date, { weekday: "short", day: "numeric", month: "short" })}
                </time>
              )}
            </span>
          </Link>

          <div className="flex shrink-0 items-center gap-2 sm:gap-4">
            {date && (
              <time dateTime={date} className="hidden text-sm font-medium text-muted lg:inline">
                {displayDate(date, { weekday: "long", day: "numeric", month: "long" })}
              </time>
            )}
            <MainNav active={active} wide={false} className="hidden md:flex" />
            <ThemeToggle />
            <HeaderStreak streak={streak} refreshKey={streakRefresh} />
          </div>
        </div>

        {/* Below md the nav gets its own row. Only one of the two navs is ever displayed. */}
        <MainNav active={active} wide className="mb-2.5 flex md:hidden" />
      </div>

      {/* Mirrors the goal bar in the summary, so progress stays visible while scrolling. */}
      {calories !== null && goal && (
        <div aria-hidden="true" className="absolute inset-x-0 -bottom-px h-[3px]">
          <div
            className={`animate-grow-right h-full transition-[width,background-color] duration-500 ease-out ${STATUS_BAR[goalStatus(calories, goal)]}`}
            style={{ width: `${progress * 100}%` }}
          />
        </div>
      )}
    </header>
  );
}
