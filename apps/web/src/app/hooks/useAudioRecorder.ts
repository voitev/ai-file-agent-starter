"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MAX_AUDIO_DURATION_MS } from "@/lib/uploads/constants";

export type AudioRecorderStatus =
  | "idle"
  | "requesting"
  | "recording"
  | "recorded"
  | "error";

export type AudioRecorderErrorCode =
  | "unsupported"
  | "insecure-context"
  | "permission-denied"
  | "no-device"
  | "recorder-error";

export interface AudioRecorderError {
  code: AudioRecorderErrorCode;
  message: string;
}

const PREFERRED_MIME_TYPES = [
  "audio/webm;codecs=opus",
  "audio/webm",
  "audio/ogg;codecs=opus",
  "audio/mp4",
];

const MIME_EXTENSIONS: Record<string, string> = {
  "audio/webm": "webm",
  "audio/ogg": "ogg",
  "audio/mp4": "m4a",
};

const TIMER_INTERVAL_MS = 250;

function pickMimeType(): string | null {
  if (typeof MediaRecorder === "undefined") {
    return null;
  }

  for (const candidate of PREFERRED_MIME_TYPES) {
    if (MediaRecorder.isTypeSupported(candidate)) {
      return candidate;
    }
  }

  return null;
}

function baseMimeType(mimeType: string): string {
  return mimeType.split(";")[0]?.trim().toLowerCase() ?? "";
}

function extensionFor(mimeType: string): string {
  return MIME_EXTENSIONS[baseMimeType(mimeType)] ?? "webm";
}

function toRecorderError(error: unknown): AudioRecorderError {
  const name = error instanceof Error ? error.name : "";

  switch (name) {
    case "NotAllowedError":
    case "SecurityError":
      return {
        code: "permission-denied",
        message:
          "Microphone access was denied. Allow it in the browser settings.",
      };
    case "NotFoundError":
    case "OverconstrainedError":
      return {
        code: "no-device",
        message: "No microphone was found.",
      };
    case "NotReadableError":
      return {
        code: "recorder-error",
        message: "The microphone is already in use by another app.",
      };
    default:
      return {
        code: "recorder-error",
        message: "Recording failed. Please try again.",
      };
  }
}

export function useAudioRecorder() {
  const [status, setStatus] = useState<AudioRecorderStatus>("idle");
  const [error, setError] = useState<AudioRecorderError | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [recordedFile, setRecordedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startedAtRef = useRef(0);
  const timerRef = useRef<number | null>(null);
  const previewUrlRef = useRef<string | null>(null);
  const discardRef = useRef(false);
  const erroredRef = useRef(false);
  const requestIdRef = useRef(0);
  const mountedRef = useRef(true);
  const stopRef = useRef<() => void>(() => {});

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const stopTracks = useCallback(() => {
    const stream = streamRef.current;
    if (stream) {
      for (const track of stream.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
  }, []);

  const revokePreview = useCallback(() => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
  }, []);

  const clearRecordedState = useCallback(() => {
    clearTimer();
    stopTracks();
    discardRef.current = false;
    erroredRef.current = false;
    chunksRef.current = [];
    recorderRef.current = null;
    revokePreview();
    setRecordedFile(null);
    setPreviewUrl(null);
    setElapsedMs(0);
  }, [clearTimer, revokePreview, stopTracks]);

  const stop = useCallback(() => {
    clearTimer();
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      recorder.stop();
      return;
    }

    clearRecordedState();
    setStatus("idle");
  }, [clearRecordedState, clearTimer]);

  const start = useCallback(async () => {
    if (status === "recording" || status === "requesting") {
      return;
    }

    clearRecordedState();
    setError(null);

    if (typeof window !== "undefined" && !window.isSecureContext) {
      setError({
        code: "insecure-context",
        message: "Microphone access requires HTTPS or localhost.",
      });
      setStatus("error");
      return;
    }

    const mimeType = pickMimeType();
    if (
      !mimeType ||
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      setError({
        code: "unsupported",
        message: "Audio recording is not supported in this browser.",
      });
      setStatus("error");
      return;
    }

    setStatus("requesting");

    const requestId = ++requestIdRef.current;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

      if (!mountedRef.current || requestIdRef.current !== requestId) {
        for (const track of stream.getTracks()) {
          track.stop();
        }
        return;
      }

      streamRef.current = stream;

      const recorder = new MediaRecorder(stream, { mimeType });
      recorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onerror = () => {
        erroredRef.current = true;
        discardRef.current = true;

        if (mountedRef.current) {
          setError({
            code: "recorder-error",
            message: "Recording failed. Please try again.",
          });
          setStatus("error");
        }

        stopRef.current();
      };

      recorder.onstop = () => {
        clearTimer();
        stopTracks();

        if (!mountedRef.current) {
          return;
        }

        const finalElapsed = Math.max(0, Date.now() - startedAtRef.current);
        recorderRef.current = null;
        setElapsedMs(finalElapsed);

        if (erroredRef.current) {
          erroredRef.current = false;
          chunksRef.current = [];
          return;
        }

        if (discardRef.current) {
          discardRef.current = false;
          chunksRef.current = [];
          setStatus("idle");
          return;
        }

        const blob = new Blob(chunksRef.current, { type: mimeType });
        chunksRef.current = [];

        if (blob.size === 0) {
          setError({
            code: "recorder-error",
            message: "The recording is empty. Please try again.",
          });
          setStatus("error");
          return;
        }

        const file = new File(
          [blob],
          `voice-message-${Date.now()}.${extensionFor(mimeType)}`,
          { type: mimeType }
        );

        revokePreview();
        const url = URL.createObjectURL(blob);
        previewUrlRef.current = url;

        setRecordedFile(file);
        setPreviewUrl(url);
        setStatus("recorded");
      };

      startedAtRef.current = Date.now();
      recorder.start(TIMER_INTERVAL_MS);

      timerRef.current = window.setInterval(() => {
        const elapsed = Date.now() - startedAtRef.current;
        setElapsedMs(elapsed);

        if (elapsed >= MAX_AUDIO_DURATION_MS) {
          stopRef.current();
        }
      }, TIMER_INTERVAL_MS);

      setStatus("recording");
    } catch (caught) {
      stopTracks();

      if (!mountedRef.current) {
        return;
      }

      setError(toRecorderError(caught));
      setStatus("error");
    }
  }, [clearRecordedState, clearTimer, revokePreview, status, stopTracks]);

  const reset = useCallback(() => {
    requestIdRef.current += 1;

    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      discardRef.current = true;
      recorder.stop();
      return;
    }

    clearRecordedState();
    setError(null);
    setStatus("idle");
  }, [clearRecordedState]);

  useEffect(() => {
    stopRef.current = stop;
  }, [stop]);

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
      clearTimer();
      discardRef.current = true;

      const recorder = recorderRef.current;
      if (recorder && recorder.state !== "inactive") {
        try {
          recorder.stop();
        } catch {
          // The recorder may already be inactive.
        }
      }

      stopTracks();
      revokePreview();
    };
  }, [clearTimer, revokePreview, stopTracks]);

  return {
    status,
    error,
    elapsedMs,
    recordedFile,
    previewUrl,
    maxDurationMs: MAX_AUDIO_DURATION_MS,
    isBusy: status === "requesting" || status === "recording",
    start,
    stop,
    cancel: reset,
    reset,
  };
}
