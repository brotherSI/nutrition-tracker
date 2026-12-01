"use client";

import { useEffect, useRef } from "react";
import { FlameIcon } from "@/components/icons";

export type CelebrationMessage = { title: string; text: string; id: number };

type Props = {
  message: CelebrationMessage | null;
  onDone: () => void;
};

const VISIBLE_MS = 5000;
const CONFETTI_MS = 3200;
// Brand, status and macro tokens, read at run time so confetti matches the theme.
const COLOR_TOKENS = ["--color-basil", "--color-ok", "--color-warn", "--color-protein", "--color-carbs", "--color-fat"];

/**
 * A streak milestone: confetti from the top of the screen and a short message.
 * With reduced motion there's no confetti, only the message.
 */
export default function Celebration({ message, onDone }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const onDoneRef = useRef(onDone);

  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => onDoneRef.current(), VISIBLE_MS);
    const canvas = canvasRef.current;
    const stop = canvas && !matchMedia("(prefers-reduced-motion: reduce)").matches ? runConfetti(canvas) : null;
    return () => {
      clearTimeout(timer);
      stop?.();
    };
  }, [message]);

  if (!message) return null;

  return (
    <>
      <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none fixed inset-0 z-40 h-full w-full" />
      <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 top-20 z-40 flex justify-center px-4">
        <div
          key={message.id}
          className="animate-toast-in pointer-events-auto flex max-w-sm items-center gap-3 rounded-2xl border border-line bg-surface py-3 pr-5 pl-3 shadow-xl"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-basil-tint text-basil-ink">
            <FlameIcon className="h-5 w-5 fill-current" />
          </span>
          <span>
            <span className="block font-display text-lg leading-tight font-bold">{message.title}</span>
            <span className="block text-sm text-muted">{message.text}</span>
          </span>
          <button
            type="button"
            onClick={() => onDoneRef.current()}
            className="ml-1 self-start rounded-md px-1.5 text-lg leading-none text-faint hover:text-ink"
            aria-label="Dismiss"
          >
            ×
          </button>
        </div>
      </div>
    </>
  );
}

type Piece = { x: number; y: number; vx: number; vy: number; size: number; spin: number; angle: number; color: string };

/** Draws falling confetti on the canvas. Returns a function that stops it. */
function runConfetti(canvas: HTMLCanvasElement): () => void {
  const context = canvas.getContext("2d");
  if (!context) return () => {};

  const scale = window.devicePixelRatio || 1;
  const width = window.innerWidth;
  const height = window.innerHeight;
  canvas.width = width * scale;
  canvas.height = height * scale;
  context.scale(scale, scale);

  const styles = getComputedStyle(document.documentElement);
  const colors = COLOR_TOKENS.map((token) => styles.getPropertyValue(token).trim()).filter(Boolean);
  const count = Math.min(180, Math.round(width / 5));
  const pieces: Piece[] = Array.from({ length: count }, () => ({
    x: Math.random() * width,
    y: -20 - Math.random() * height * 0.4,
    vx: (Math.random() - 0.5) * 3,
    vy: 2 + Math.random() * 3,
    size: 6 + Math.random() * 6,
    spin: (Math.random() - 0.5) * 0.3,
    angle: Math.random() * Math.PI,
    color: colors[Math.floor(Math.random() * colors.length)] ?? "#2d6a4f",
  }));

  const start = performance.now();
  let frame = 0;

  function draw(now: number) {
    const elapsed = now - start;
    context!.clearRect(0, 0, width, height);
    // Fade out over the last 600 ms.
    context!.globalAlpha = Math.max(0, Math.min(1, (CONFETTI_MS - elapsed) / 600));
    for (const piece of pieces) {
      piece.vy += 0.05;
      piece.vx *= 0.99;
      piece.x += piece.vx + Math.sin((elapsed + piece.size * 100) / 300) * 0.6;
      piece.y += piece.vy;
      piece.angle += piece.spin;
      context!.save();
      context!.translate(piece.x, piece.y);
      context!.rotate(piece.angle);
      context!.fillStyle = piece.color;
      context!.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2);
      context!.restore();
    }
    if (elapsed < CONFETTI_MS) frame = requestAnimationFrame(draw);
    else context!.clearRect(0, 0, width, height);
  }

  frame = requestAnimationFrame(draw);
  return () => cancelAnimationFrame(frame);
}
