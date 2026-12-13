import { redirect } from "next/navigation";
import { getCurrentUser } from "./auth";
import type { User } from "./db";

/**
 * For pages: the signed-in user, or a redirect to sign in that comes back to
 * `path` afterwards. Server only.
 */
export async function requireUser(path: string): Promise<User> {
  const user = await getCurrentUser();
  if (!user) redirect(path === "/" ? "/login" : `/login?next=${encodeURIComponent(path)}`);
  return user;
}

/** Only same-site paths, so ?next= can't send someone to another website. */
export function safeNext(value: string | string[] | undefined): string {
  return typeof value === "string" && value.startsWith("/") && !value.startsWith("//") && !value.startsWith("/\\")
    ? value
    : "/";
}
