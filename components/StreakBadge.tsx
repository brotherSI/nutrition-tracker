import { FlameIcon } from "@/components/icons";
import type { Streak } from "@/lib/types";

function days(count: number): string {
  return `${count} ${count === 1 ? "day" : "days"}`;
}

/**
 * A small pill with the logging streak: the flame and the number of days, the
 * same at every width. Lit once food is logged today. The full wording (and the
 * best run) is in the tooltip and for screen readers.
 */
export default function StreakBadge({ streak }: { streak: Streak }) {
  const { current, best, today } = streak;
  const lit = today === "done";

  const hint = lit
    ? "Today is logged."
    : current > 0
      ? "Log something today to keep it going."
      : "Log food today to start one.";
  const sentence = `Logging streak: ${days(current)} in a row. ${hint} Best: ${days(best)}.`;

  return (
    <p
      title={sentence}
      className={`flex shrink-0 items-center gap-1 rounded-full border py-1 pr-2.5 pl-2 font-display text-sm font-bold tabular-nums transition-colors duration-500 ${
        lit ? "border-transparent bg-basil-tint text-basil-ink" : "border-line text-muted"
      }`}
    >
      {/* Keyed on lit, so the flame pops the moment today gets logged. */}
      <FlameIcon key={lit ? "lit" : "unlit"} className={`h-4 w-4 ${lit ? "animate-pop fill-current" : ""}`} />
      <span aria-hidden="true" className="leading-none">
        {current}
      </span>
      <span className="sr-only">{sentence}</span>
    </p>
  );
}
