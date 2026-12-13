import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { estimateErrorResponse, estimateFromImage } from "@/lib/gemini";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_NOTE_LENGTH = 500;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];

export async function POST(request: NextRequest) {
  const user = await requireApiUser();
  if (user instanceof NextResponse) return user;
  const form = await request.formData().catch(() => null);
  if (!form) {
    return NextResponse.json({ error: "Send the photo as multipart/form-data" }, { status: 400 });
  }

  const image = form.get("image");
  const note = form.get("description");

  if (!(image instanceof File) || image.size === 0) {
    return NextResponse.json({ error: "image file is required" }, { status: 400 });
  }
  if (!ALLOWED_TYPES.includes(image.type)) {
    return NextResponse.json({ error: "image must be JPEG, PNG, WebP, HEIC or HEIF" }, { status: 415 });
  }
  if (image.size > MAX_IMAGE_BYTES) {
    return NextResponse.json({ error: "image must be 5 MB or smaller" }, { status: 413 });
  }
  if (note !== null && (typeof note !== "string" || note.length > MAX_NOTE_LENGTH)) {
    return NextResponse.json(
      { error: `description must be text of ${MAX_NOTE_LENGTH} characters or fewer` },
      { status: 400 },
    );
  }

  try {
    const imageBase64 = Buffer.from(await image.arrayBuffer()).toString("base64");
    return NextResponse.json(await estimateFromImage(imageBase64, image.type, note?.trim() || undefined));
  } catch (error) {
    return estimateErrorResponse(error);
  }
}
