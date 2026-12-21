import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, type ErrorComponentProps } from "@tanstack/react-router";
import { ChevronDown, Heart } from "lucide-react";
import type { ReactNode } from "react";

import heroLandscape from "@/assets/hero-landscape.jpg.asset.json";
import heroPortrait from "@/assets/hero-portrait.jpg.asset.json";
import { Countdown } from "@/components/anniversary/Countdown";
import { FloatingHearts } from "@/components/anniversary/FloatingHearts";
import { Gallery } from "@/components/anniversary/Gallery";
import { MusicPlayer } from "@/components/anniversary/MusicPlayer";
import { Planner } from "@/components/anniversary/Planner";
import { Reasons } from "@/components/anniversary/Reasons";
import { SecretEnvelope } from "@/components/anniversary/SecretEnvelope";
import { HER_NAME } from "@/lib/anniversary";
import { getPhotos, getSiteExtras } from "@/lib/anniversary.functions";

const photosQuery = queryOptions({
  queryKey: ["photos"],
  queryFn: () => getPhotos(),
});

const extrasQuery = queryOptions({
  queryKey: ["site-extras"],
  queryFn: () => getSiteExtras(),
});

export const Route = createFileRoute("/")({
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(photosQuery),
      context.queryClient.ensureQueryData(extrasQuery),
    ]),
  head: () => ({
    meta: [
      { title: `For ${HER_NAME} — Our Anniversary` },
      { name: "description", content: "A surprise made only for you. Open it, and plan our night." },
      { property: "og:title", content: `For ${HER_NAME} — Our Anniversary` },
      { property: "og:description", content: "A surprise made only for you. Open it, and plan our night." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Index,
  errorComponent: ({ error }: ErrorComponentProps) => (
    <div className="flex min-h-screen items-center justify-center px-6 text-center">
      <p className="font-display text-2xl text-foreground">
        {error instanceof Error ? "This page didn't open. Please try again." : "Please try again."}
      </p>
    </div>
  ),
  notFoundComponent: () => (
    <div className="flex min-h-screen items-center justify-center px-6 text-center">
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

function Index() {
  const { data: photos } = useSuspenseQuery(photosQuery);
  const { data: extras } = useSuspenseQuery(extrasQuery);

  return (
    <main className="bg-velvet">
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
            className="animate-rise mt-6 font-script text-7xl leading-none text-gold sm:text-9xl"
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
          <p className="font-script text-5xl text-gold">{HER_NAME},</p>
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

        <SecretEnvelope note={extras.secretNote} />
      </Section>

      <Section eyebrow="Our memories" title="Moments I keep">
        <Gallery photos={photos.gallery} />
        {photos.gallery.length > 0 && (
          <p className="mt-5 text-center text-xs uppercase tracking-[0.26em] text-muted-foreground">
            Tap any photo to open it full screen
          </p>
        )}
      </Section>

      <Section eyebrow="Tap each heart" title="Six reasons, out of a thousand">
        <div className="mx-auto max-w-4xl">
          <Reasons />
        </div>
      </Section>

      <Section id="our-night" eyebrow="Your wish, my plan" title="Design our night">
        <p className="mx-auto -mt-4 mb-10 max-w-xl text-center text-muted-foreground">
          Choose the day, the time, the place and the food. I&apos;ll take care of everything else.
        </p>
        <Planner />
      </Section>

      <footer className="border-t border-border px-6 py-10 pb-24 text-center sm:pb-10">
        <p className="font-script text-3xl text-gold">Made with love, for {HER_NAME}</p>
      </footer>

      <MusicPlayer track={extras.music} />
    </main>
  );
}
