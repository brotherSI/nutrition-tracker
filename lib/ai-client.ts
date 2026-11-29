import type { NutritionEstimate } from "./types";

// Browser-side helpers for the Gemini routes. Errors thrown here carry a message
// that is safe to show to the user as is.

const FALLBACK_ERROR = "Something went wrong while looking that up. Please try again.";
const MAX_DIMENSION = 1600;
const PASS_THROUGH_TYPES = ["image/jpeg", "image/png", "image/webp"];
const PASS_THROUGH_BYTES = 1.5 * 1024 * 1024;

async function postForEstimate(url: string, init: RequestInit): Promise<NutritionEstimate> {
  let response: Response;
  try {
    response = await fetch(url, { method: "POST", ...init });
  } catch (error) {
    if (init.signal?.aborted) throw error;
    throw new Error("Couldn't reach the app. Check that it's still running and try again.");
  }

  const body = (await response.json().catch(() => null)) as
    | (Partial<NutritionEstimate> & { error?: string })
    | null;
  if (!response.ok) throw new Error(body?.error ?? FALLBACK_ERROR);
  if (!body || !Array.isArray(body.items) || !body.totals) throw new Error(FALLBACK_ERROR);
  return body as NutritionEstimate;
}

export function estimateFromText(description: string, signal: AbortSignal): Promise<NutritionEstimate> {
  return postForEstimate("/api/ai/text", {
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ description }),
    signal,
  });
}

export function estimateFromPhoto(photo: File, note: string, signal: AbortSignal): Promise<NutritionEstimate> {
  const form = new FormData();
  form.append("image", photo);
  if (note.trim()) form.append("description", note.trim());
  return postForEstimate("/api/ai/image", { body: form, signal });
}

/**
 * Shrinks large photos to at most 1600 px on the longest side as JPEG, so phone
 * photos upload quickly and stay under the server's 5 MB limit. Returns the
 * original file when it's already small or the browser can't decode it (for
 * example HEIC outside Safari); the server then checks it.
 */
export async function prepareImage(file: File): Promise<File> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return file;
  }

  try {
    const scale = Math.min(1, MAX_DIMENSION / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size <= PASS_THROUGH_BYTES && PASS_THROUGH_TYPES.includes(file.type)) return file;

    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext("2d");
    if (!context) return file;
    // JPEG has no transparency, so give transparent PNGs a white background.
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
    if (!blob) return file;
    return new File([blob], `${file.name.replace(/\.[^.]+$/, "")}.jpg`, { type: "image/jpeg" });
  } finally {
    bitmap.close();
  }
}
