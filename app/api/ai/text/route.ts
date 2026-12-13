import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { estimateErrorResponse, estimateFromText } from "@/lib/gemini";

const MAX_DESCRIPTION_LENGTH = 500;

export async function POST(request: NextRequest) {
  const user = await requireApiUser();
  if (user instanceof NextResponse) return user;
  const body: unknown = await request.json().catch(() => null);
  const { description } = (body ?? {}) as { description?: unknown };

  if (typeof description !== "string" || !description.trim()) {
    return NextResponse.json({ error: "description is required" }, { status: 400 });
  }
  if (description.length > MAX_DESCRIPTION_LENGTH) {
    return NextResponse.json(
      { error: `description must be ${MAX_DESCRIPTION_LENGTH} characters or fewer` },
      { status: 400 },
    );
  }

  try {
    return NextResponse.json(await estimateFromText(description.trim()));
  } catch (error) {
    return estimateErrorResponse(error);
  }
}
