import type { LogEntry } from "./types";

// Browser helpers for the log routes. Safe to import from client components.

/** Puts a just-removed entry back where it was (PUT /api/log/[id]). Throws if that fails. */
export async function restoreEntry(entry: LogEntry): Promise<void> {
  const { id, ...rest } = entry;
  const response = await fetch(`/api/log/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(rest),
  });
  // 409 means it's already back (e.g. undo pressed twice): that's the outcome wanted.
  if (!response.ok && response.status !== 409) throw new Error(String(response.status));
}
