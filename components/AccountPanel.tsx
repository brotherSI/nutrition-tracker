"use client";

import { useState } from "react";
import ErrorNotice from "@/components/ErrorNotice";

/** "Signed in as …" with a Sign out button, at the foot of the Profile page. */
export default function AccountPanel({ email, className = "" }: { email: string; className?: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function signOut() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error();
      // A full page load, so nothing from this account stays in memory.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/login");
    } catch {
      setError("Couldn’t sign out. Check your connection and try again.");
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="account-heading" className={`animate-fade-up mx-auto mt-10 ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-4 sm:p-5">
        <div className="min-w-0">
          <h2 id="account-heading" className="font-display text-lg font-bold tracking-tight">
            Account
          </h2>
          <p className="truncate text-sm text-muted">
            Signed in as <span className="font-semibold text-ink">{email}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={signOut}
          disabled={busy}
          className="rounded-lg border border-line px-3.5 py-2 font-semibold hover:bg-paper disabled:opacity-60"
        >
          {busy ? "Signing out…" : "Sign out"}
        </button>
      </div>
      {error && <ErrorNotice message={error} className="mt-3" />}
    </section>
  );
}
