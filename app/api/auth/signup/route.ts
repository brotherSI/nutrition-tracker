import { NextRequest, NextResponse } from "next/server";
import { hashPassword, normalizeEmail, passwordProblem, startSession } from "@/lib/auth";
import { createUser } from "@/lib/db";

/** Body { email, password }. Creates the account and signs it in. */
export async function POST(request: NextRequest) {
  const body: unknown = await request.json().catch(() => null);
  const { email: rawEmail, password } = (body ?? {}) as Record<string, unknown>;

  const email = normalizeEmail(rawEmail);
  if (!email) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }
  const problem = passwordProblem(password);
  if (problem) {
    return NextResponse.json({ error: problem }, { status: 400 });
  }

  const user = await createUser(email, await hashPassword(password as string));
  if (!user) {
    return NextResponse.json(
      { error: "There’s already an account with that email. Sign in instead." },
      { status: 409 },
    );
  }

  await startSession(user.id);
  return NextResponse.json({ user: { email: user.email } }, { status: 201 });
}
