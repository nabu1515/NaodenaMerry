import { useEffect, useRef, type RefObject } from "react";

import type { MusicTrack } from "@/lib/anniversary";

const TARGET_VOLUME = 0.5;
const FADE_STEP_MS = 80;
const FADE_STEP_DELTA = 0.035;

/** Tiny silent WAV used only to unlock the <audio> element synchronously on tap (iOS/Android). */
export const SILENT_AUDIO_DATA_URI =
  "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";

export function primeAudioElement(audio: HTMLAudioElement | null): void {
  if (!audio) return;
  try {
    if (!audio.src || audio.src === window.location.href) {
      audio.src = SILENT_AUDIO_DATA_URI;
    }
    audio.volume = 0;
    const p = audio.play();
    if (p && typeof p.catch === "function") {
      p.catch(() => {
        // Browser may still require a subsequent gesture; handled by unlock listeners.
      });
    }
  } catch {
    // ignore
  }
}

/**
 * Pure background audio player — NO visible Play/Pause button.
 * Starts automatically with a smooth fade-in (and unlocks seamlessly on first
 * touch/click/key if a browser blocked initial autoplay).
 */
export function MusicPlayer({
  track,
  sharedAudioRef,
}: {
  track: MusicTrack | null;
  sharedAudioRef?: RefObject<HTMLAudioElement | null>;
}) {
  const internalRef = useRef<HTMLAudioElement>(null);
  const fadeRef = useRef<number | null>(null);

  useEffect(() => {
    if (!track) return;
    const audio = sharedAudioRef?.current ?? internalRef.current;
    if (!audio) return;

    let cancelled = false;

    const clearFade = () => {
      if (fadeRef.current !== null) {
        window.clearInterval(fadeRef.current);
        fadeRef.current = null;
      }
    };

    const startPlayback = async (): Promise<boolean> => {
      if (cancelled) return false;
      try {
        if (audio.src !== track.url) {
          audio.src = track.url;
          audio.load();
        }
        audio.loop = true;
        if (!audio.paused && audio.volume >= TARGET_VOLUME - 0.01) return true;
        clearFade();
        audio.volume = 0;
        await audio.play();
        fadeRef.current = window.setInterval(() => {
          if (cancelled || audio.paused) {
            clearFade();
            return;
          }
          const next = Math.min(TARGET_VOLUME, audio.volume + FADE_STEP_DELTA);
          audio.volume = next;
          if (next >= TARGET_VOLUME) clearFade();
        }, FADE_STEP_MS);
        return true;
      } catch {
        return false;
      }
    };

    const removeUnlockListeners = () => {
      window.removeEventListener("pointerdown", handleGesture);
      window.removeEventListener("touchstart", handleGesture);
      window.removeEventListener("click", handleGesture);
      window.removeEventListener("keydown", handleGesture);
    };

    const handleGesture = () => {
      void startPlayback().then((started) => {
        if (started) removeUnlockListeners();
      });
    };

    const handleVisibility = () => {
      if (!document.hidden && audio.paused && !cancelled) {
        void startPlayback();
      }
    };

    void startPlayback().then((started) => {
      if (cancelled) return;
      if (!started) {
        window.addEventListener("pointerdown", handleGesture, { passive: true });
        window.addEventListener("touchstart", handleGesture, { passive: true });
        window.addEventListener("click", handleGesture, { passive: true });
        window.addEventListener("keydown", handleGesture, { passive: true });
      }
    });

    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      cancelled = true;
      clearFade();
      removeUnlockListeners();
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [track, sharedAudioRef]);

  if (sharedAudioRef || !track) return null;

  return <audio ref={internalRef} src={track.url} loop autoPlay preload="auto" playsInline className="hidden" aria-hidden />;
}
