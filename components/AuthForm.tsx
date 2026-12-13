"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import AuthBackground from "@/components/AuthBackground";
import ErrorNotice from "@/components/ErrorNotice";
import { LogoMark } from "@/components/icons";
import ThemeToggle from "@/components/ThemeToggle";

type Mode = "login" | "signup";

const COPY: Record<Mode, { title: string; intro: string; submit: string; busy: string; switchText: string; switchLink: string }> = {
  signup: {
    title: "Create your account",
    intro: "Sign up to start logging what you eat. Your log, goals and streak are saved to your account.",
    submit: "Create account",
    busy: "Creating account…",
    switchText: "Already have an account?",
    switchLink: "Sign in",
  },
  login: {
    title: "Welcome",
    intro: "Sign in to see today’s log, your trends and your streak.",
    submit: "Sign in",
    busy: "Signing in…",
    switchText: "New here?",
    switchLink: "Create an account",
  },
};

const MIN_PASSWORD = 8;

/** Sign in or sign up: email and password, inline errors, then a full page load into the app. */
export default function AuthForm({ mode, next }: { mode: Mode; next: string }) {
  const copy = COPY[mode];
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  function validate() {
    const errors: typeof fieldErrors = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) errors.email = "Enter a valid email address.";
    if (mode === "signup" && password.length < MIN_PASSWORD) {
      errors.password = `Use at least ${MIN_PASSWORD} characters.`;
    } else if (!password) {
      errors.password = "Enter your password.";
    }
    setFieldErrors(errors);
    if (errors.email) emailRef.current?.focus();
    else if (errors.password) passwordRef.current?.focus();
    return !errors.email && !errors.password;
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!validate()) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      if (!response.ok) {
        const data: { error?: string } = await response.json().catch(() => ({}));
        setError(data.error ?? "Something went wrong. Please try again.");
        setBusy(false);
        return;
      }
      // New accounts start on Profile to set their targets; returning users go back where they were.
      window.location.assign(mode === "signup" && next === "/" ? "/profile" : next);
    } catch {
      setError("Couldn’t reach the server. Check your connection and try again.");
      setBusy(false);
    }
  }

  const switchHref = `/${mode === "login" ? "signup" : "login"}${next === "/" ? "" : `?next=${encodeURIComponent(next)}`}`;
  const input =
    "w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-base placeholder:text-faint focus:border-basil aria-[invalid=true]:border-over";

  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-hidden">
      <AuthBackground />
      <header className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between px-4 sm:h-16 sm:px-6">
        <span className="flex items-center gap-2.5">
          <LogoMark className="h-8 w-8 text-basil" />
          <span className="font-display text-base font-bold tracking-tight sm:text-xl">Nutrition Tracker</span>
        </span>
        <ThemeToggle />
      </header>

      <main className="flex flex-1 items-start justify-center px-4 pt-8 pb-16 sm:items-center sm:pt-0">
        <div className="animate-fade-up w-full max-w-md rounded-2xl border border-line bg-surface p-5 shadow-xl shadow-ink/5 sm:p-8">
          <h1
            className={`border-b-[6px] border-ink pb-2 font-display text-3xl font-extrabold tracking-tight ${
              mode === "login" ? "text-center" : ""
            }`}
          >
            {copy.title}
          </h1>
          <p className="mt-3 text-muted">{copy.intro}</p>

          <form onSubmit={submit} noValidate className="mt-6 space-y-4">
            <div>
              <label htmlFor="auth-email" className="mb-1.5 block font-semibold">
                Email
              </label>
              <input
                ref={emailRef}
                id="auth-email"
                type="email"
                autoComplete="email"
                inputMode="email"
                autoCapitalize="none"
                spellCheck={false}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                aria-invalid={fieldErrors.email ? true : undefined}
                aria-describedby={fieldErrors.email ? "auth-email-error" : undefined}
                className={input}
              />
              {fieldErrors.email && (
                <p id="auth-email-error" className="animate-expand mt-1.5 text-sm text-over">
                  {fieldErrors.email}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="auth-password" className="mb-1.5 block font-semibold">
                Password
              </label>
              <div className="relative">
                <input
                  ref={passwordRef}
                  id="auth-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete={mode === "signup" ? "new-password" : "current-password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  aria-invalid={fieldErrors.password ? true : undefined}
                  aria-describedby={
                    [mode === "signup" ? "auth-password-hint" : "", fieldErrors.password ? "auth-password-error" : ""]
                      .filter(Boolean)
                      .join(" ") || undefined
                  }
                  className={`${input} pr-16`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((shown) => !shown)}
                  aria-pressed={showPassword}
                  className="absolute inset-y-1 right-1 rounded-md px-2.5 text-sm font-semibold text-basil-ink hover:bg-paper"
                >
                  {showPassword ? "Hide" : "Show"}
                  <span className="sr-only"> password</span>
                </button>
              </div>
              {mode === "signup" && (
                <p id="auth-password-hint" className="mt-1.5 text-sm text-muted">
                  At least {MIN_PASSWORD} characters.
                </p>
              )}
              {fieldErrors.password && (
                <p id="auth-password-error" className="animate-expand mt-1.5 text-sm text-over">
                  {fieldErrors.password}
                </p>
              )}
            </div>

            {error && <ErrorNotice message={error} />}

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-lg bg-basil px-5 py-2.5 font-semibold text-white hover:bg-basil-dark disabled:opacity-60"
            >
              {busy ? copy.busy : copy.submit}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-muted">
            {copy.switchText}{" "}
            <Link href={switchHref} className="font-semibold text-basil-ink underline-offset-2 hover:underline">
              {copy.switchLink}
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
