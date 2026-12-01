"use client";

import { useEffect } from "react";
import { CheckIcon } from "@/components/icons";

export type ToastMessage = { text: string; id: number };

type Props = {
  message: ToastMessage | null;
  onDismiss: () => void;
};

const VISIBLE_MS = 3500;

/** A short confirmation at the bottom of the screen, so actions feel answered even when the log is off-screen. */
export default function Toast({ message, onDismiss }: Props) {
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(onDismiss, VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [message, onDismiss]);

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
    >
      {message && (
        <p
          key={message.id}
          className="animate-toast-in pointer-events-auto flex max-w-md items-center gap-2.5 rounded-full bg-ink py-2.5 pr-5 pl-3 text-sm font-medium text-paper shadow-lg shadow-ink/20"
        >
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-basil">
            <CheckIcon className="h-3.5 w-3.5" strokeWidth={3} />
          </span>
          {message.text}
        </p>
      )}
    </div>
  );
}
