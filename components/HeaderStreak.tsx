"use client";

import { useEffect, useState } from "react";
import { FlameIcon } from "@/components/icons";
import StreakBadge from "@/components/StreakBadge";
import { localToday } from "@/lib/dates";
import type { Streak } from "@/lib/types";

type Props = {
  /** The page's own streak (Today loads it with the log). Leave undefined to load it here. */
  streak?: Streak | null;
  /** Change it to reload (Trends bumps it after editing a past day). */
  refreshKey?: number;
};

/**
 * The streak badge in the header. Today passes its streak in, so it updates
 * as food is logged; other pages load it here, again when the tab comes back
 * into view. Until it arrives (or if it fails to load) a quiet placeholder
 * pill holds its place.
 */
export default function HeaderStreak({ streak, refreshKey = 0 }: Props) {
  const [loaded, setLoaded] = useState<Streak | null>(null);
  const ownsData = streak === undefined;

  useEffect(() => {
    if (!ownsData) return;
    let cancelled = false;
    const load = () =>
      fetch(`/api/streaks?date=${localToday()}`)
        .then((response) => (response.ok ? response.json() : Promise.reject()))
        .then((data: Streak) => {
          if (!cancelled) setLoaded(data);
        })
        .catch(() => {});
    load();
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") load();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [ownsData, refreshKey]);

  const shown = ownsData ? loaded : streak;
  return shown ? <StreakBadge streak={shown} /> : <StreakPlaceholder />;
}

/** Same size as the badge, so the header doesn't shift when the streak arrives. */
function StreakPlaceholder() {
  return (
    <p
      aria-hidden="true"
      className="flex shrink-0 items-center gap-1 rounded-full border border-line py-1 pr-2.5 pl-2 font-display text-sm font-bold text-faint"
    >
      <FlameIcon className="h-4 w-4" />
      <span className="leading-none">–</span>
    </p>
  );
}
