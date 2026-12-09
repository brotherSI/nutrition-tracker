"use client";

import { useEffect, useState } from "react";
import { CheckIcon } from "@/components/icons";

export type ToastAction = { label: string; onAction: () => void };
export type ToastMessage = { text: string; id: number; action?: ToastAction };

type Props = {
  message: ToastMessage | null;
  onDismiss: () => void;
};

const VISIBLE_MS = 3500;
/** Longer when there's something to do, like Undo. */
const ACTION_VISIBLE_MS = 8000;

function isTyping(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
}

/**
 * A short confirmation at the bottom of the screen, so actions feel answered
 * even when the log is off-screen. With an action (Undo), it stays longer,
 * pauses while hovered or focused, and Ctrl/Cmd+Z runs it.
 */
export default function Toast({ message, onDismiss }: Props) {
  // Which toast is paused, by id, so a toast removed while hovered or focused can't leave the next one paused.
  const [pausedId, setPausedId] = useState<number | null>(null);
  const paused = message !== null && pausedId === message.id;
  const action = message?.action;

  useEffect(() => {
    if (!message || paused) return;
    const timer = setTimeout(onDismiss, message.action ? ACTION_VISIBLE_MS : VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [message, paused, onDismiss]);

  useEffect(() => {
    if (!action) return;
    const onKeyDown = (event: KeyboardEvent) => {
      // Leave Ctrl+Z alone in text fields, where it undoes typing.
      if ((event.ctrlKey || event.metaKey) && !event.shiftKey && event.key.toLowerCase() === "z" && !isTyping(event.target)) {
        event.preventDefault();
        onDismiss();
        action.onAction();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [action, onDismiss]);

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
    >
      {message && (
        <p
          key={message.id}
          onMouseEnter={() => setPausedId(message.id)}
          onMouseLeave={() => setPausedId(null)}
          onFocus={() => setPausedId(message.id)}
          onBlur={() => setPausedId(null)}
          className={`animate-toast-in pointer-events-auto flex max-w-md items-center gap-2.5 rounded-full bg-ink py-2.5 pl-3 text-sm font-medium text-paper shadow-lg shadow-ink/20 ${
            action ? "pr-2" : "pr-5"
          }`}
        >
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-basil">
            <CheckIcon className="h-3.5 w-3.5" strokeWidth={3} />
          </span>
          <span className="min-w-0">{message.text}</span>
          {action && (
            <button
              type="button"
              onClick={() => {
                onDismiss();
                action.onAction();
              }}
              aria-keyshortcuts="Control+Z Meta+Z"
              className="-my-1 shrink-0 rounded-full px-3 py-1 font-semibold text-paper underline underline-offset-2 hover:bg-paper/15 focus-visible:outline-paper"
            >
              {action.label}
            </button>
          )}
        </p>
      )}
    </div>
  );
}
