"use client";

import { useEffect, useRef, useState } from "react";
import type { NutritionEstimate } from "@/lib/types";

/** Tracks one Gemini lookup at a time: loading, result, error and cancelling. */
export function useAiLookup() {
  const [loading, setLoading] = useState(false);
  const [estimate, setEstimate] = useState<NutritionEstimate | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Changes with every new result, so the review list remounts with fresh checkboxes.
  const [resultKey, setResultKey] = useState(0);
  const controller = useRef<AbortController | null>(null);

  useEffect(() => () => controller.current?.abort(), []);

  async function run(lookup: (signal: AbortSignal) => Promise<NutritionEstimate>) {
    controller.current?.abort();
    const current = new AbortController();
    controller.current = current;
    setLoading(true);
    setError(null);
    setEstimate(null);

    try {
      const result = await lookup(current.signal);
      if (current.signal.aborted) return;
      setEstimate(result);
      setResultKey((key) => key + 1);
    } catch (caught) {
      // A cancelled or replaced lookup isn't an error worth showing.
      if (!current.signal.aborted) {
        setError(caught instanceof Error ? caught.message : "Something went wrong. Please try again.");
      }
    } finally {
      if (controller.current === current) {
        controller.current = null;
        setLoading(false);
      }
    }
  }

  function cancel() {
    controller.current?.abort();
    controller.current = null;
    setLoading(false);
  }

  function reset() {
    cancel();
    setEstimate(null);
    setError(null);
  }

  return { loading, estimate, error, resultKey, run, cancel, reset };
}
