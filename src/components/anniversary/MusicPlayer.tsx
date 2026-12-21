import { Music, Pause, Play } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import type { MusicTrack } from "@/lib/anniversary";

const TARGET_VOLUME = 0.45;
const FADE_STEP_MS = 80;
const FADE_STEP_DELTA = 0.03;

export function MusicPlayer({ track }: { track: MusicTrack | null }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const fadeRef = useRef<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [waitingForTap, setWaitingForTap] = useState(false);

  const clearFade = useCallback(() => {
    if (fadeRef.current !== null) {
      window.clearInterval(fadeRef.current);
      fadeRef.current = null;
    }
  }, []);

  const playWithFade = useCallback(async (): Promise<boolean> => {
    const audio = audioRef.current;
    if (!audio) return false;
    clearFade();
    audio.volume = 0;
    try {
      await audio.play();
      setIsPlaying(true);
      setWaitingForTap(false);
      fadeRef.current = window.setInterval(() => {
        if (!audioRef.current) {
          clearFade();
          return;
        }
        const next = Math.min(TARGET_VOLUME, audioRef.current.volume + FADE_STEP_DELTA);
        audioRef.current.volume = next;
        if (next >= TARGET_VOLUME) clearFade();
      }, FADE_STEP_MS);
      return true;
    } catch {
      setIsPlaying(false);
      setWaitingForTap(true);
      return false;
    }
  }, [clearFade]);

  useEffect(() => {
    if (!track) return;
    let cancelled = false;
    let unlocked = false;

    const removeUnlockListeners = () => {
      window.removeEventListener("pointerdown", handleFirstInteraction);
      window.removeEventListener("keydown", handleFirstInteraction);
    };

    const handleFirstInteraction = (event: Event) => {
      if (unlocked || cancelled) return;
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest("[data-music-player]")) return;
      unlocked = true;
      removeUnlockListeners();
      void playWithFade();
    };

    // Try gentle autoplay immediately; if blocked, start seamlessly on first tap anywhere.
    void playWithFade().then((started) => {
      if (cancelled) return;
      if (!started) {
        window.addEventListener("pointerdown", handleFirstInteraction, { passive: true });
        window.addEventListener("keydown", handleFirstInteraction, { passive: true });
      } else {
        unlocked = true;
      }
    });

    return () => {
      cancelled = true;
      clearFade();
      removeUnlockListeners();
    };
  }, [track, playWithFade, clearFade]);

  if (!track) return null;

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      clearFade();
      audio.pause();
      setIsPlaying(false);
      setWaitingForTap(false);
    } else {
      void playWithFade();
    }
  };

  return (
    <>
      <audio ref={audioRef} src={track.url} loop preload="auto" playsInline />
      <div data-music-player className="fixed bottom-5 right-5 z-40">
        <button
          type="button"
          onClick={togglePlay}
          aria-label={isPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
          className={`group flex items-center gap-2.5 rounded-full border border-primary/40 bg-card/85 px-3.5 py-2.5 text-foreground shadow-luxe backdrop-blur-md transition-all hover:border-primary hover:bg-card active:scale-95 ${
            waitingForTap ? "animate-glow" : ""
          }`}
        >
          <span className="flex size-8 items-center justify-center rounded-full bg-gold text-primary-foreground shadow-sm">
            {isPlaying ? <Pause className="size-3.5 fill-current" /> : <Play className="size-3.5 translate-x-px fill-current" />}
          </span>

          <span className="flex max-w-36 flex-col text-left leading-tight">
            <span className="truncate text-[0.65rem] uppercase tracking-[0.22em] text-primary">
              {isPlaying ? "Now playing" : waitingForTap ? "Tap for music" : "Paused"}
            </span>
            <span className="truncate font-display text-sm text-foreground">{track.title}</span>
          </span>

          {isPlaying ? (
            <span aria-hidden className="ml-0.5 flex h-4 items-end gap-0.5 pr-1">
              <span className="h-full w-0.5 origin-bottom animate-eq-bar rounded-full bg-primary" style={{ animationDelay: "0s" }} />
              <span className="h-full w-0.5 origin-bottom animate-eq-bar rounded-full bg-primary" style={{ animationDelay: "0.22s" }} />
              <span className="h-full w-0.5 origin-bottom animate-eq-bar rounded-full bg-primary" style={{ animationDelay: "0.45s" }} />
            </span>
          ) : (
            <Music aria-hidden className="mr-0.5 size-3.5 text-primary/70 transition-transform group-hover:scale-110" />
          )}
        </button>
      </div>
    </>
  );
}
