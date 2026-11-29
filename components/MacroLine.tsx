import { MACROS, formatGrams, type Macro } from "@/lib/nutrition";

/** Protein, carbs and fat as coloured initials with grams, matching the summary's legend. */
export default function MacroLine({ values }: { values: Record<Macro, number> }) {
  return (
    <span className="inline-flex flex-wrap gap-x-2.5">
      {MACROS.map((macro) => (
        <span key={macro.key} className="tabular-nums">
          <abbr title={macro.label} className={`font-semibold no-underline ${macro.text}`}>
            {macro.short}
          </abbr>{" "}
          {formatGrams(values[macro.key])}
        </span>
      ))}
    </span>
  );
}
