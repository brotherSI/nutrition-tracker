import { NextRequest, NextResponse } from "next/server";
import { normalizeEmail, startSession, timingDummyHash, verifyPassword } from "@/lib/auth";
import { findUserByEmail } from "@/lib/db";

// A light brake on password guessing: after MAX_FAILURES wrong passwords for an
// email, further tries wait out the window. In memory, so it's per server
// instance; enough to slow a script down, not a full defence.
const MAX_FAILURES = 10;
const WINDOW_MS = 15 * 60 * 1000;
const failures = new Map<string, { count: number; since: number }>();

function isLocked(email: string): boolean {
  const record = failures.get(email);
  if (!record) return false;
  if (Date.now() - record.since > WINDOW_MS) {
    failures.delete(email);
    return false;
  }
  return record.count >= MAX_FAILURES;
}

function recordFailure(email: string) {
  const record = failures.get(email);
  if (record && Date.now() - record.since <= WINDOW_MS) record.count++;
  else failures.set(email, { count: 1, since: Date.now() });
}

/** Body { email, password }. Signs in and sets the session cookie. */
export async function POST(request: NextRequest) {
  const body: unknown = await request.json().catch(() => null);
  const { email: rawEmail, password } = (body ?? {}) as Record<string, unknown>;

  const email = normalizeEmail(rawEmail);
  if (!email || typeof password !== "string" || !password) {
    return NextResponse.json({ error: "Enter your email and password." }, { status: 400 });
  }
  if (isLocked(email)) {
    return NextResponse.json(
      { error: "Too many wrong passwords. Wait 15 minutes and try again." },
      { status: 429 },
    );
  }

  const user = await findUserByEmail(email);
  // Check a password either way, so a wrong email takes as long as a wrong password.
  const valid = await verifyPassword(password, user?.passwordHash ?? (await timingDummyHash()));
  if (!user || !valid) {
    recordFailure(email);
    return NextResponse.json({ error: "That email and password don’t match an account." }, { status: 401 });
  }

  failures.delete(email);
  await startSession(user.id);
  return NextResponse.json({ user: { email: user.email } });
}
