"use client";

import { useEffect, useRef, useState } from "react";
import ErrorNotice from "@/components/ErrorNotice";
import { CameraIcon } from "@/components/icons";

type Props = {
  onCapture: (photo: File) => void;
  onClose: () => void;
};

/** Turns a getUserMedia failure into a message that says what to do next. */
function cameraErrorMessage(error: unknown): string {
  const name = error instanceof DOMException ? error.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") {
    return "Camera access is blocked. Allow it in your browser’s site settings, or upload a photo instead.";
  }
  if (name === "NotFoundError" || name === "OverconstrainedError") {
    return "No camera found on this device. Upload a photo instead.";
  }
  if (name === "NotReadableError") {
    return "The camera is in use by another app. Close it and try again, or upload a photo instead.";
  }
  return "Couldn’t start the camera. Upload a photo instead.";
}

/** An in-page viewfinder for devices whose file picker can't open the camera, such as laptops. */
export default function CameraCapture({ onCapture, onClose }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let cancelled = false;

    navigator.mediaDevices
      // Prefer the rear camera where there is one; laptops fall back to the webcam.
      .getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1600 } }, audio: false })
      .then((media) => {
        if (cancelled) {
          media.getTracks().forEach((track) => track.stop());
          return;
        }
        stream = media;
        if (video.current) video.current.srcObject = media;
      })
      .catch((caught) => {
        if (!cancelled) setError(cameraErrorMessage(caught));
      });

    // Stopping the tracks turns the camera light off.
    return () => {
      cancelled = true;
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  function capture() {
    const element = video.current;
    if (!element || !element.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = element.videoWidth;
    canvas.height = element.videoHeight;
    canvas.getContext("2d")?.drawImage(element, 0, 0);
    canvas.toBlob(
      (blob) => {
        if (blob) onCapture(new File([blob], `meal-${Date.now()}.jpg`, { type: "image/jpeg" }));
      },
      "image/jpeg",
      0.9,
    );
  }

  if (error) {
    return (
      <div>
        <ErrorNotice className="" message={error} />
        <button
          type="button"
          onClick={onClose}
          className="mt-3 rounded-lg border border-line px-3 py-1.5 text-sm font-medium hover:border-ink/30"
        >
          Back
        </button>
      </div>
    );
  }

  return (
    <div>
      <div className="relative overflow-hidden rounded-xl border border-line bg-black">
        <video
          ref={video}
          autoPlay
          playsInline
          muted
          onLoadedMetadata={() => setReady(true)}
          aria-label="Camera preview"
          className="aspect-[4/3] max-h-[55vh] w-full object-cover"
        />
        {!ready && (
          <p className="absolute inset-0 flex items-center justify-center text-sm text-white/80">Starting camera…</p>
        )}
      </div>
      <div className="mt-3 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg px-3 py-2 text-sm font-medium text-muted hover:bg-line-soft hover:text-ink"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={capture}
          disabled={!ready}
          className="flex items-center gap-2 rounded-lg bg-basil px-4 py-2.5 text-sm font-semibold text-white hover:bg-basil-dark disabled:opacity-50"
        >
          <CameraIcon className="h-4 w-4" />
          Take photo
        </button>
      </div>
    </div>
  );
}
