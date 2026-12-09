"use client";

import { useState, useSyncExternalStore } from "react";
import { MoonIcon, SunIcon } from "@/components/icons";

type Theme = "light" | "dark";

// The theme lives on <html data-theme>, set before paint by the script in
// app/layout.tsx. The choice is saved in localStorage only: it's a display
// preference and never touches the food log or goals.
const STORAGE_KEY = "theme";

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

function getTheme(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

export default function ThemeToggle() {
  const theme = useSyncExternalStore<Theme | null>(subscribe, getTheme, () => null);
  const next: Theme = theme === "dark" ? "light" : "dark";
  // Only spin after a click, not when the page first loads.
  const [spun, setSpun] = useState(false);

  function toggle() {
    setSpun(true);
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Storage can be blocked (private mode); the theme still applies for this visit.
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={theme === null ? "Switch theme" : `Switch to ${next} mode`}
      title={theme === null ? "Switch theme" : `Switch to ${next} mode`}
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-muted hover:text-ink"
    >
      {theme === "dark" ? (
        <SunIcon key="sun" className={`h-4 w-4 ${spun ? "animate-spin-in" : ""}`} />
      ) : (
        <MoonIcon key="moon" className={`h-4 w-4 ${spun ? "animate-spin-in" : ""}`} />
      )}
    </button>
  );
}
