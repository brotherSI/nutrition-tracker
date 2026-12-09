"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  value: number;
  format: (value: number) => string;
  /** Milliseconds. */
  duration?: number;
};

const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * A number that counts to its new value when it changes (from 0 the first
 * time), so adding food visibly moves the totals. With reduced motion it just
 * shows the value. Only use it where the number first appears after data
 * loads in the browser, so the server render never differs.
 */
export default function AnimatedNumber({ value, format, duration = 600 }: Props) {
  const [shown, setShown] = useState(0);
  const current = useRef(0);

  useEffect(() => {
    const start = current.current;
    let frame = 0;
    if (start === value || reducedMotion()) {
      frame = requestAnimationFrame(() => {
        current.current = value;
        setShown(value);
      });
      return () => cancelAnimationFrame(frame);
    }
    const startTime = performance.now();
    const tick = (now: number) => {
      const progress = Math.min((now - startTime) / duration, 1);
      const eased = 1 - (1 - progress) ** 3;
      current.current = start + (value - start) * eased;
      setShown(current.current);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, duration]);

  return <>{format(shown)}</>;
}
