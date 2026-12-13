import { NextResponse } from "next/server";
import { endSession } from "@/lib/auth";

/** Ends the current session and clears its cookie. */
export async function POST() {
  await endSession();
  return new NextResponse(null, { status: 204 });
}
