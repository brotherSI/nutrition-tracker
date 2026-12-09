import { FlameIcon } from "@/components/icons";
import type { Streak } from "@/lib/types";

function days(count: number): string {
  return `${count} ${count === 1 ? "day" : "days"}`;
}

/** A small pill with the logging streak; lit once food is logged today. */
export default function StreakBadge({ streak }: { streak: Streak }) {
  const { current, best, today } = streak;
  const lit = today === "done";

  const label = current > 0 ? `${current}-day streak` : "Start a streak";
  const hint = lit
    ? "Today is logged."
    : current > 0
      ? "Log something today to keep it going."
      : "Log food today to start one.";
  const sentence = `Logging streak: ${days(current)} in a row. ${hint} Best: ${days(best)}.`;

  return (
    <p
      title={sentence}
      className={`flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold tabular-nums transition-colors duration-500 ${
        lit ? "border-transparent bg-basil-tint text-basil-ink" : "border-line text-muted"
      }`}
    >
      {/* Keyed on lit, so the flame pops the moment today gets logged. */}
      <FlameIcon key={lit ? "lit" : "unlit"} className={`h-3.5 w-3.5 ${lit ? "animate-pop fill-current" : ""}`} />
      <span aria-hidden="true" className="whitespace-nowrap">
        {label}
        {best > current && <span className="font-medium text-faint"> · Best {best}</span>}
      </span>
      <span className="sr-only">{sentence}</span>
    </p>
  );
}
