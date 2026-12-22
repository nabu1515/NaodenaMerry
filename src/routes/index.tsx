import { createFileRoute, type ErrorComponentProps } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ChevronDown, Heart, Lock, QrCode, Sparkles } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";

import heroLandscape from "@/assets/hero-landscape.jpg.asset.json";
import heroPortrait from "@/assets/hero-portrait.jpg.asset.json";
import { Countdown } from "@/components/anniversary/Countdown";
import { FloatingHearts } from "@/components/anniversary/FloatingHearts";
import { Gallery } from "@/components/anniversary/Gallery";
import { MusicPlayer, primeAudioElement } from "@/components/anniversary/MusicPlayer";
import { Planner } from "@/components/anniversary/Planner";
import { Reasons } from "@/components/anniversary/Reasons";
import { SecretEnvelope } from "@/components/anniversary/SecretEnvelope";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { HER_NAME, type GateStatus, type UnlockedContent } from "@/lib/anniversary";
import { checkInviteGate, unlockSurprise } from "@/lib/anniversary.functions";

const UNLOCK_STORAGE_PREFIX = "naodena-unlock-proof:";

type IndexSearch = { key: string };

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): IndexSearch => ({
    key: typeof search["key"] === "string" ? search["key"] : "",
  }),
  loaderDeps: ({ search }) => ({ key: search.key }),
  loader: ({ deps }) => checkInviteGate({ data: { key: deps.key } }),
  head: () => ({
    meta: [
      { title: "Private Invitation" },
      { name: "description", content: "A private invitation." },
      { property: "og:title", content: "Private Invitation" },
      { property: "og:description", content: "Scan the heart QR code to open." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow, noarchive" },
    ],
  }),
  component: Index,
  errorComponent: ({ error }: ErrorComponentProps) => (
    <div className="flex min-h-screen items-center justify-center bg-velvet px-6 text-center">
      <p className="font-display text-2xl text-foreground">
        {error instanceof Error ? "This page didn't open. Please try again." : "Please try again."}
      </p>
    </div>
  ),
  notFoundComponent: () => (
    <div className="flex min-h-screen items-center justify-center bg-velvet px-6 text-center">
      <p className="font-display text-2xl text-foreground">Nothing here.</p>
    </div>
  ),
});

function Section({
  id,
  eyebrow,
  title,
  children,
}: {
  id?: string;
  eyebrow: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="mx-auto w-full max-w-6xl scroll-mt-10 px-5 py-20 sm:px-8 sm:py-28">
      <div className="mb-10 text-center sm:mb-14">
        <p className="eyebrow">{eyebrow}</p>
        <h2 className="mt-4 font-display text-4xl font-medium text-foreground sm:text-6xl">{title}</h2>
        <div className="mx-auto mt-6 flex items-center justify-center gap-3 text-primary">
          <span className="h-px w-12 bg-primary/50" />
          <Heart className="size-3 fill-primary" />
          <span className="h-px w-12 bg-primary/50" />
        </div>
      </div>
      {children}
    </section>
  );
}

function GateShell({ children }: { children: ReactNode }) {
  return (
    <main className="bg-velvet relative flex min-h-svh items-center justify-center overflow-hidden px-5 py-12">
      <FloatingHearts />
      <div className="animate-rise relative z-10 w-full max-w-md rounded-3xl border border-primary/35 bg-card/80 p-8 text-center shadow-luxe backdrop-blur-md sm:p-10">
        {children}
      </div>
    </main>
  );
}

function Index() {
  const initialGate = Route.useLoaderData();
  const { key: inviteKey } = Route.useSearch();
  const unlock = useServerFn(unlockSurprise);
  const audioRef = useRef<HTMLAudioElement>(null);

  const [gate, setGate] = useState<GateStatus>(initialGate);
  const [unlocked, setUnlocked] = useState<UnlockedContent | null>(null);
  const [unlockProof, setUnlockProof] = useState("");
  const [specialName, setSpecialName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const storageKey = `${UNLOCK_STORAGE_PREFIX}${inviteKey || "direct"}`;

  // Sync gate state when navigating with a different ?key=
  useEffect(() => {
    setGate(initialGate);
    setUnlocked(null);
    setUnlockProof("");
    setError(null);
  }, [initialGate, inviteKey]);

  // Restore active session seamlessly on refresh while the site is still open.
  useEffect(() => {
    if (gate.status !== "locked") return;
    let savedProof = "";
    try {
      savedProof = window.sessionStorage.getItem(storageKey) ?? "";
    } catch {
      return;
    }
    if (!savedProof) return;

    let active = true;
    void unlock({ data: { key: inviteKey, unlockProof: savedProof } })
      .then((res) => {
        if (!active) return;
        if (res.ok) {
          setUnlockProof(res.unlockProof);
          setUnlocked(res.content);
        } else {
          try {
            window.sessionStorage.removeItem(storageKey);
          } catch {
            // ignore
          }
          if (res.status === "closed") {
            setGate({ status: "closed", reason: "manual" });
          } else if (res.status === "qr_required") {
            setGate({ status: "qr_required" });
          }
        }
      })
      .catch(() => {
        // Stay on lock screen if session check fails.
      });
    return () => {
      active = false;
    };
  }, [gate.status, inviteKey, storageKey, unlock]);

  const handleUnlock = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!specialName.trim()) {
      setError("Please enter our Anniversary Day (DD/MM/YY in GC).");
      return;
    }
    setError(null);
    setChecking(true);
    // Unlock audio synchronously inside her tap so iOS/Android play automatically once loaded.
    primeAudioElement(audioRef.current);
    try {
      const res = await unlock({ data: { key: inviteKey, specialName: specialName.trim() } });
      if (res.ok) {
        setUnlockProof(res.unlockProof);
        setUnlocked(res.content);
        try {
          window.sessionStorage.setItem(storageKey, res.unlockProof);
        } catch {
          // ignore
        }
      } else if (res.status === "qr_required") {
        setGate({ status: "qr_required" });
      } else if (res.status === "closed") {
        setGate({ status: "closed", reason: "responded" });
      } else {
        setError(res.error);
      }
    } catch {
      setError("Could not open right now. Please try again.");
    } finally {
      setChecking(false);
    }
  };

  const handleSealed = () => {
    try {
      window.sessionStorage.removeItem(storageKey);
    } catch {
      // ignore
    }
  };

  const renderView = (): ReactNode => {
  if (!unlocked) {
    if (gate.status === "qr_required") {
      return (
        <GateShell>
          <span className="mx-auto flex size-16 items-center justify-center rounded-full border border-primary/40 bg-accent/30 text-primary">
            <QrCode className="size-8" />
          </span>
          <p className="eyebrow mt-6">Private</p>
          <h1 className="mt-2 font-display text-4xl text-foreground">Invitation only</h1>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            This private page can only be opened by scanning the heart QR code.
          </p>
        </GateShell>
      );
    }

    if (gate.status === "closed") {
      return (
        <GateShell>
          <span className="mx-auto flex size-16 items-center justify-center rounded-full bg-gold text-primary-foreground shadow-lg">
            <Heart className="size-7 fill-current" />
          </span>
          <p className="eyebrow mt-6">Sealed</p>
          <h1 className="mt-2 font-display text-4xl text-foreground">
            {gate.reason === "responded"
              ? "Already opened & saved"
              : gate.reason === "limit_reached"
                ? "Key limit reached"
                : "Closed for now"}
          </h1>
          <p className="mt-3 font-display text-lg italic leading-relaxed text-muted-foreground">
            {gate.reason === "responded"
              ? "This surprise has already been opened and her wishes are safely sealed just for us."
              : gate.reason === "limit_reached"
                ? "This private key has already been opened all allowed times and is now sealed."
                : "This private invitation is currently closed."}
          </p>
        </GateShell>
      );
    }

    return (
      <GateShell>
        <Sparkles aria-hidden className="mx-auto size-4 text-primary/70" />
        <span className="animate-glow mx-auto mt-4 flex size-16 items-center justify-center rounded-full bg-gold text-primary-foreground shadow-lg">
          <Lock className="size-7" />
        </span>
        <p className="eyebrow mt-6">Closed for you</p>
        <h1 className="mt-2 font-queen text-5xl font-medium italic tracking-wide text-gold">Surprise</h1>
        <p className="mt-3 font-display text-lg leading-relaxed text-foreground/90">{gate.promptText}</p>

        <form onSubmit={handleUnlock} className="mt-6 space-y-4">
          <Input
            type="text"
            autoComplete="off"
            aria-label="Anniversary Day (DD/MM/YY in GC)"
            placeholder="DD/MM"
            value={specialName}
            onChange={(event) => setSpecialName(event.target.value)}
            disabled={checking}
            className="h-12 border-primary/35 bg-background/50 text-center font-display text-xl tracking-wide"
          />
          {error && (
            <p role="alert" className="rounded-xl border border-destructive/50 bg-destructive/10 p-3 text-sm text-foreground">
              {error}
            </p>
          )}
          <Button
            type="submit"
            disabled={checking}
            className="animate-glow h-12 w-full rounded-full bg-gold text-xs font-medium uppercase tracking-[0.28em] text-primary-foreground hover:opacity-90"
          >
            {checking ? "Opening…" : "Open my surprise"}
          </Button>
        </form>
      </GateShell>
    );
  }

  const { photos, music, secretNote, reasons, plannerOptions } = unlocked;

  return (
    <main className="bg-velvet animate-rise">
      {/* Opening: one full picture with her name over it */}
      <header className="relative flex min-h-svh items-end justify-center overflow-hidden sm:items-center">
        {photos.hero ? (
          <img
            src={photos.hero.url}
            alt=""
            fetchPriority="high"
            className="absolute inset-0 size-full object-cover"
          />
        ) : (
          <picture>
            <source media="(min-width: 768px)" srcSet={heroLandscape.url} />
            <img
              src={heroPortrait.url}
              alt=""
              fetchPriority="high"
              className="absolute inset-0 size-full object-cover"
            />
          </picture>
        )}
        <div className="absolute inset-0 bg-linear-to-b from-ink/70 via-ink/35 to-background" />
        <FloatingHearts />

        <div className="relative z-10 mx-auto max-w-3xl px-6 pb-28 pt-24 text-center sm:pb-24">
          <p className="eyebrow animate-rise">6 · January · 2027</p>
          <h1
            className="animate-rise mt-6 font-queen text-6xl font-medium italic leading-tight tracking-wide text-gold sm:text-8xl"
            style={{ animationDelay: "0.15s" }}
          >
            {HER_NAME}
          </h1>
          <p
            className="animate-rise mt-6 font-display text-3xl font-medium text-foreground sm:text-5xl"
            style={{ animationDelay: "0.3s" }}
          >
            Happy Anniversary, my love
          </p>
          <p
            className="animate-rise mx-auto mt-5 max-w-md text-base text-foreground/80 sm:text-lg"
            style={{ animationDelay: "0.45s" }}
          >
            Every day with you is my favourite. This little corner of the world was made only for you.
          </p>
          <a
            href="#countdown"
            className="animate-rise animate-glow mt-10 inline-flex h-14 items-center justify-center rounded-full bg-gold px-10 text-xs font-medium uppercase tracking-[0.3em] text-primary-foreground transition-opacity hover:opacity-90"
            style={{ animationDelay: "0.6s" }}
          >
            Open your surprise
          </a>
        </div>
        <ChevronDown
          aria-hidden
          className="absolute bottom-6 left-1/2 size-6 -translate-x-1/2 animate-bounce text-primary/80"
        />
      </header>

      <Section id="countdown" eyebrow="Counting every second" title="Until our day">
        <div className="mx-auto max-w-3xl">
          <Countdown />
        </div>
      </Section>

      <Section eyebrow="From my heart" title="A letter for you">
        <article className="mx-auto max-w-2xl rounded-3xl border border-border bg-card/70 p-7 shadow-luxe backdrop-blur-sm sm:p-12">
          <p className="font-queen text-4xl font-medium italic tracking-wide text-gold sm:text-5xl">{HER_NAME},</p>
          <div className="mt-6 space-y-5 font-display text-xl leading-relaxed text-foreground/90 sm:text-2xl">
            <p>
              I still remember the moment I knew my life had quietly changed. It was nothing loud, only you, smiling,
              and suddenly everything made sense.
            </p>
            <p>
              Thank you for your patience, your laughter, and the way you hold my hand when the world gets heavy. You
              are my calm and my adventure at the same time.
            </p>
            <p>
              Today I don&apos;t want to give you only words. Keep scrolling, because the night ahead is yours to
              design.
            </p>
          </div>
          <p className="mt-8 text-right font-script text-4xl text-gold">Forever yours</p>
        </article>

        <SecretEnvelope note={secretNote} />
      </Section>

      <Section eyebrow="Our memories" title="Moments I keep">
        <Gallery photos={photos.gallery} secretNote={secretNote} />
        {photos.gallery.length > 0 && (
          <p className="mt-5 text-center text-xs uppercase tracking-[0.26em] text-muted-foreground">
            Tap any photo to open it full screen
          </p>
        )}
      </Section>

      <Section
        eyebrow="Tap each heart"
        title={reasons.length === 6 ? "Six reasons, out of a thousand" : `${reasons.length} reasons, out of a thousand`}
      >
        <div className="mx-auto max-w-4xl">
          <Reasons reasons={reasons} />
        </div>
      </Section>

      <Section id="our-night" eyebrow="Your wish, my plan" title="Design our night">
        <p className="mx-auto -mt-4 mb-10 max-w-xl text-center text-muted-foreground">
          Choose the day, the time, the place and the food. I&apos;ll take care of everything else.
        </p>
        <Planner
          inviteKey={inviteKey}
          unlockProof={unlockProof}
          options={plannerOptions}
          onSealed={handleSealed}
        />
      </Section>

      <footer className="border-t border-border px-6 py-10 text-center">
        <p className="font-queen text-2xl font-medium italic tracking-wide text-gold sm:text-3xl">
          made by naod to {HER_NAME}
        </p>
      </footer>

      <MusicPlayer track={music} sharedAudioRef={audioRef} />
    </main>
  );
  };

  return (
    <>
      <audio ref={audioRef} loop autoPlay preload="auto" playsInline className="hidden" aria-hidden />
      {renderView()}
    </>
  );
}
