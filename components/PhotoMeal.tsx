"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import AiReview from "@/components/AiReview";
import CameraCapture from "@/components/CameraCapture";
import ErrorNotice from "@/components/ErrorNotice";
import { CameraIcon, UploadIcon } from "@/components/icons";
import Spinner from "@/components/Spinner";
import { useAiLookup } from "@/components/useAiLookup";
import { estimateFromPhoto, prepareImage } from "@/lib/ai-client";
import type { NutritionItem } from "@/lib/types";

const MAX_NOTE_LENGTH = 500;

type Props = {
  mealLabel: string;
  onAddItems: (items: NutritionItem[]) => Promise<boolean>;
};

function isImageFile(file: File): boolean {
  // Some browsers report HEIC photos with an empty type, so fall back to the extension.
  return file.type.startsWith("image/") || /\.(heic|heif)$/i.test(file.name);
}

export default function PhotoMeal({ mealLabel, onAddItems }: Props) {
  const [photo, setPhoto] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [pickError, setPickError] = useState<string | null>(null);
  const lookup = useAiLookup();
  const previewRef = useRef<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [source, setSource] = useState<"camera" | "upload">("upload");

  // Object URLs hold the image in memory until revoked.
  useEffect(() => () => {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
  }, []);

  function showPhoto(file: File | null) {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = file ? URL.createObjectURL(file) : null;
    setPreviewUrl(previewRef.current);
    setPhoto(file);
  }

  function choosePhoto(event: ChangeEvent<HTMLInputElement>) {
    const chosen = event.target.files?.[0];
    // Clearing the input lets the same file be chosen again later.
    event.target.value = "";
    if (!chosen) return;

    lookup.reset();
    if (!isImageFile(chosen)) {
      setPickError("That file isn’t a photo. Choose a JPEG, PNG, WebP or HEIC image.");
      return;
    }
    setPickError(null);
    setSource(event.target === cameraInput.current ? "camera" : "upload");
    showPhoto(chosen);
  }

  /**
   * Phones and tablets open their own camera app through a file input with
   * `capture`. Elsewhere (laptops), file inputs can't reach the webcam, so an
   * in-page viewfinder is used, which needs a secure origin such as localhost.
   */
  function takePhoto() {
    const touch = window.matchMedia("(pointer: coarse)").matches;
    if (touch || !navigator.mediaDevices?.getUserMedia) {
      cameraInput.current?.click();
      return;
    }
    lookup.reset();
    setPickError(null);
    setCameraOpen(true);
  }

  function captured(file: File) {
    setCameraOpen(false);
    setSource("camera");
    showPhoto(file);
  }

  function removePhoto() {
    lookup.reset();
    setPickError(null);
    showPhoto(null);
  }

  function analyze() {
    if (!photo || lookup.loading) return;
    lookup.run(async (signal) => estimateFromPhoto(await prepareImage(photo), note, signal));
  }

  async function add(items: NutritionItem[]) {
    const saved = await onAddItems(items);
    if (saved) {
      removePhoto();
      setNote("");
    }
    return saved;
  }

  const error = pickError ?? lookup.error;

  return (
    <div className="p-4 sm:p-5">
      {/* Upload has no capture attribute, so phones offer both the camera and the photo library. */}
      <input
        ref={fileInput}
        id="meal-photo"
        type="file"
        accept="image/*"
        onChange={choosePhoto}
        className="hidden"
      />
      {/* capture opens the rear camera straight away on phones. */}
      <input
        ref={cameraInput}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={choosePhoto}
        className="hidden"
      />

      {cameraOpen && <CameraCapture onCapture={captured} onClose={() => setCameraOpen(false)} />}

      {!photo && !cameraOpen && (
        <div className="flex flex-col items-center gap-2 rounded-xl border-2 border-dashed border-line px-4 py-8 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-basil-tint text-basil-ink">
            <CameraIcon className="h-6 w-6" />
          </span>
          <p className="font-semibold">Photograph your meal</p>
          <p className="max-w-xs text-sm text-muted">
            Gemini identifies each food on the plate and estimates its nutrition.
          </p>
          <div className="mt-2 flex w-full max-w-xs flex-col gap-2 sm:flex-row">
            <button
              type="button"
              onClick={takePhoto}
              className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-basil px-4 py-2.5 text-sm font-semibold text-white hover:bg-basil-dark"
            >
              <CameraIcon className="h-4 w-4" />
              Take photo
            </button>
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-line px-4 py-2.5 text-sm font-semibold hover:border-basil hover:text-basil-ink"
            >
              <UploadIcon className="h-4 w-4" />
              Upload photo
            </button>
          </div>
          <p className="text-xs text-faint">JPEG, PNG, WebP or HEIC</p>
        </div>
      )}

      {photo && previewUrl && (
        <div>
          <div className="animate-expand relative overflow-hidden rounded-xl border border-line bg-paper">
            {/* A local blob preview, which next/image can't optimise. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={previewUrl} alt="Your meal photo" className="max-h-72 w-full object-contain" />
            <div className="absolute top-2 right-2 flex gap-1.5">
              <button
                type="button"
                onClick={() => (source === "camera" ? takePhoto() : fileInput.current?.click())}
                disabled={lookup.loading}
                className="rounded-lg bg-surface/90 px-3 py-1.5 text-sm font-medium shadow-sm backdrop-blur hover:bg-surface disabled:opacity-50"
              >
                {source === "camera" ? "Retake" : "Change"}
              </button>
              <button
                type="button"
                onClick={removePhoto}
                disabled={lookup.loading}
                className="rounded-lg bg-surface/90 px-3 py-1.5 text-sm font-medium shadow-sm backdrop-blur hover:bg-surface disabled:opacity-50"
              >
                Remove
              </button>
            </div>
          </div>

          <label htmlFor="photo-note" className="mt-4 block text-sm font-medium">
            Anything to add? <span className="font-normal text-muted">(optional)</span>
          </label>
          <input
            id="photo-note"
            type="text"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            maxLength={MAX_NOTE_LENGTH}
            disabled={lookup.loading}
            placeholder="e.g. I only ate half the rice"
            className="mt-1.5 w-full rounded-xl border border-line bg-paper/60 px-3 py-2.5 placeholder:text-faint focus:border-basil focus:bg-surface disabled:opacity-60"
          />

          {!lookup.loading && !lookup.estimate && (
            <button
              type="button"
              onClick={analyze}
              className="mt-3 w-full rounded-lg bg-basil px-4 py-2.5 text-sm font-semibold text-white hover:bg-basil-dark"
            >
              Estimate nutrition
            </button>
          )}
        </div>
      )}

      {lookup.loading && <Spinner label="Analyzing your photo…" onCancel={lookup.cancel} />}

      {error && <ErrorNotice message={error} />}

      {lookup.estimate && (
        <AiReview
          key={lookup.resultKey}
          estimate={lookup.estimate}
          mealLabel={mealLabel}
          emptyMessage="No food found in this photo. Try a clearer, closer shot of your plate."
          onAdd={add}
          onDiscard={lookup.reset}
        />
      )}
    </div>
  );
}
