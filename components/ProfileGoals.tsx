"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import AccountPanel from "@/components/AccountPanel";
import AppHeader from "@/components/AppHeader";
import ErrorNotice from "@/components/ErrorNotice";
import ProfileResults from "@/components/ProfileResults";
import ProfileWizard from "@/components/ProfileWizard";
import Toast, { type ToastMessage } from "@/components/Toast";
import { localToday } from "@/lib/dates";
import type { SavedProfile, UserProfile } from "@/lib/profile";
import { EMPTY_DRAFT, draftFromProfile, formatWeight, type Draft } from "@/lib/profile-form";
import { loadProfile, localProfileStorage, saveProfile, setProfileStorage, updateWeight } from "@/lib/profile-store";
import { recalculateTargets } from "@/lib/targets";
import { GOAL_LIMITS } from "@/lib/types";

type View = { kind: "loading" } | { kind: "wizard"; draft: Draft; key: number } | { kind: "results" };

const clamp = (value: number, { min, max }: { min: number; max: number }) => Math.min(max, Math.max(min, Math.round(value)));

type Props = {
  userId: number;
  email: string;
  /** True for the first account, which keeps the profile saved before accounts existed. */
  ownsLegacyProfile: boolean;
};

/**
 * Profile & Goals: a first visit walks through the form; later visits open on
 * the results, with "Edit profile" to go back into the form. The account
 * (email, sign out) sits underneath.
 */
export default function ProfileGoals({ userId, email, ownsLegacyProfile }: Props) {
  const router = useRouter();
  const [view, setView] = useState<View>({ kind: "loading" });
  const [saved, setSaved] = useState<SavedProfile | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const notify = useCallback((text: string) => setToast((current) => ({ text, id: (current?.id ?? 0) + 1 })), []);
  const dismissToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    setProfileStorage(localProfileStorage(userId, ownsLegacyProfile));
    loadProfile().then((profile) => {
      setSaved(profile);
      setView(profile ? { kind: "results" } : { kind: "wizard", draft: EMPTY_DRAFT, key: 0 });
    });
  }, [userId, ownsLegacyProfile]);

  function showResults() {
    setView({ kind: "results" });
    window.scrollTo({ top: 0 });
    requestAnimationFrame(() => document.getElementById("results-heading")?.focus({ preventScroll: true }));
  }

  async function complete(profile: UserProfile): Promise<string | null> {
    try {
      setSaved(await saveProfile(profile));
      setNotice(null);
      notify("Profile saved. Here are your targets.");
    } catch {
      // Storage blocked or full: still show the numbers, but say they won't be remembered.
      setSaved({ profile, targets: recalculateTargets(profile) });
      setNotice("Couldn’t save your profile on this device, so it won’t be here next time. Your targets are below.");
    }
    showResults();
    return null;
  }

  function edit() {
    if (!saved) return;
    setView((current) => ({ kind: "wizard", draft: draftFromProfile(saved.profile), key: current.kind === "wizard" ? current.key + 1 : 1 }));
    window.scrollTo({ top: 0 });
  }

  async function recalculate() {
    if (!saved) return;
    try {
      setSaved(await saveProfile(saved.profile));
      notify("Targets recalculated.");
    } catch {
      setSaved({ ...saved, targets: recalculateTargets(saved.profile) });
      notify("Targets recalculated, but couldn’t be saved on this device.");
    }
  }

  async function changeWeight(weightKg: number): Promise<string | null> {
    try {
      const next = await updateWeight(weightKg);
      setSaved(next);
      notify(`Weight updated to ${formatWeight(weightKg, next.profile.units)}. Targets recalculated.`);
      return null;
    } catch {
      return "Couldn’t save your new weight. Please try again.";
    }
  }

  /** Copies the calorie and protein targets into the Today page's goals, then goes there. */
  async function startTracking(): Promise<string | null> {
    if (!saved) return null;
    try {
      const response = await fetch("/api/goal", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goal: clamp(saved.targets.calories, GOAL_LIMITS.calories),
          proteinGoal: clamp(saved.targets.macros.protein.grams, GOAL_LIMITS.protein),
          date: localToday(),
        }),
      });
      if (!response.ok) {
        const data: { error?: string } = await response.json().catch(() => ({}));
        return data.error ?? "Couldn’t set your daily goals. Please try again.";
      }
    } catch {
      return "Couldn’t set your daily goals. Check your connection and try again.";
    }
    router.push("/");
    return null;
  }

  return (
    <>
      <AppHeader active="profile" />

      <main className="mx-auto max-w-6xl px-4 pt-6 pb-24 sm:px-6 sm:pt-8">
        {view.kind === "loading" && (
          <div aria-hidden="true" className="mx-auto max-w-2xl animate-pulse space-y-4">
            <div className="h-24 rounded-2xl bg-line-soft" />
            <div className="h-80 rounded-2xl bg-line-soft" />
          </div>
        )}

        {view.kind === "wizard" && (
          <>
            {!saved && (
              <div className="mx-auto mb-6 max-w-2xl">
                <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">Profile &amp; goals</h1>
                <p className="mt-1 text-muted">
                  Answer a few questions and we’ll work out your daily calories, macros and water. Saved on this device only, for this account.
                </p>
              </div>
            )}
            {saved && <h1 className="sr-only">Edit your profile</h1>}
            <ProfileWizard
              key={view.key}
              initialDraft={view.draft}
              onComplete={complete}
              onCancel={saved ? showResults : undefined}
            />
          </>
        )}

        {view.kind === "results" && saved && (
          <>
            {notice && <ErrorNotice message={notice} className="mx-auto mb-4 max-w-4xl" />}
            <ProfileResults
              saved={saved}
              onEdit={edit}
              onRecalculate={recalculate}
              onStartTracking={startTracking}
              onUpdateWeight={changeWeight}
            />
          </>
        )}

        {view.kind !== "loading" && (
          <AccountPanel email={email} className={view.kind === "wizard" ? "max-w-2xl" : "max-w-4xl"} />
        )}
      </main>

      <Toast message={toast} onDismiss={dismissToast} />
    </>
  );
}
