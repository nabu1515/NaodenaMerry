import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Heart,
  Sparkles,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { MAX_GALLERY_PHOTOS, type Photo } from "@/lib/anniversary";

function shufflePhotos(items: Photo[]): Photo[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const REACTIONS = ["heart", "kiss", "sparkle", "flower"] as const;
type ReactionKind = (typeof REACTIONS)[number];

const REACTION_TEXT: Record<ReactionKind, string> = {
  heart: "Our favourite moment",
  kiss: "A forehead kiss for you",
  sparkle: "Still makes us smile",
  flower: "A rose for my queen",
};

/**
 * Editorial SVG couple: a noticeably tall man and short woman holding hands,
 * walking smoothly between framed memories and reacting romantically on arrival.
 */
function AnimatedCouple({
  walking,
  facingLeft,
  reaction,
  showReaction,
}: {
  walking: boolean;
  facingLeft: boolean;
  reaction: ReactionKind;
  showReaction: boolean;
}) {
  const leanDown = showReaction && (reaction === "kiss" || reaction === "flower");

  return (
    <div
      className="relative flex flex-col items-center select-none"
      style={{
        transform: facingLeft ? "scaleX(-1)" : "scaleX(1)",
        transition: "transform 280ms ease",
      }}
    >
      {/* Cute floating reaction right above the couple when they arrive */}
      {showReaction && (
        <div
          className="animate-reaction-pop pointer-events-none absolute -top-6 left-1/2 z-20 flex flex-col items-center"
          style={{ transform: facingLeft ? "scaleX(-1)" : undefined }}
        >
          {reaction === "heart" && <Heart className="size-6 fill-rose text-rose drop-shadow" />}
          {reaction === "kiss" && (
            <div className="flex items-center gap-0.5">
              <Heart className="size-4 fill-rose text-rose" />
              <Heart className="size-5 fill-primary text-primary" />
            </div>
          )}
          {reaction === "sparkle" && <Sparkles className="size-6 text-primary drop-shadow" />}
          {reaction === "flower" && (
            <span className="flex items-center gap-1 rounded-full bg-ink/80 px-2 py-0.5 text-sm shadow">
              🌹
            </span>
          )}
        </div>
      )}

      {/* Tall man & short woman SVG silhouette in champagne gold & warm rose */}
      <svg
        width="88"
        height="108"
        viewBox="0 0 88 108"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`overflow-visible drop-shadow-[0_6px_14px_rgba(0,0,0,0.65)] ${
          walking ? "animate-couple-bob" : ""
        }`}
        aria-hidden
      >
        {/* Subtle ground shadow */}
        <ellipse cx="44" cy="103" rx="28" ry="4" fill="rgba(0,0,0,0.45)" />

        {/* === TALL MAN (left) === */}
        <g>
          {/* Legs */}
          <line
            x1="28"
            y1="66"
            x2="24"
            y2="100"
            stroke="#e4c986"
            strokeWidth="5"
            strokeLinecap="round"
            style={{ transformOrigin: "28px 66px" }}
            className={walking ? "animate-leg-swing-a" : ""}
          />
          <line
            x1="34"
            y1="66"
            x2="38"
            y2="100"
            stroke="#c9a45c"
            strokeWidth="5"
            strokeLinecap="round"
            style={{ transformOrigin: "34px 66px" }}
            className={walking ? "animate-leg-swing-b" : ""}
          />

          {/* Upper body (bends gently down toward her for forehead kiss / rose!) */}
          <g
            style={{
              transformOrigin: "31px 66px",
              transform: leanDown ? "rotate(13deg)" : "rotate(0deg)",
              transition: "transform 420ms cubic-bezier(0.22, 1, 0.36, 1)",
            }}
          >
            {/* Torso / jacket */}
            <path
              d="M21 36 C21 29, 41 29, 41 36 L39 68 L23 68 Z"
              fill="#e4c986"
            />
            {/* Tie / shirt detail */}
            <path d="M31 32 L29 44 L31 48 L33 44 Z" fill="#3a1620" opacity="0.6" />
            {/* Head */}
            <circle cx="31" cy="20" r="9.5" fill="#f3dfb0" />
            {/* Hair */}
            <path d="M21.5 19 C22 10, 40 9, 40.5 18 C37 14, 26 14, 21.5 19 Z" fill="#2b1218" />
            {/* Arm reaching down to hold her hand */}
            <path
              d={leanDown && reaction === "flower" ? "M38 40 Q49 48 53 45" : "M39 40 Q45 54 47 64"}
              stroke="#e4c986"
              strokeWidth="4.2"
              strokeLinecap="round"
            />
            {leanDown && reaction === "flower" && (
              <circle cx="55" cy="43" r="3.4" fill="#d95872" />
            )}
          </g>
        </g>

        {/* === SHORT WOMAN (right) === */}
        <g>
          {/* Legs */}
          <line
            x1="56"
            y1="82"
            x2="53"
            y2="100"
            stroke="#e0899c"
            strokeWidth="3.8"
            strokeLinecap="round"
            style={{ transformOrigin: "56px 82px" }}
            className={walking ? "animate-leg-swing-b" : ""}
          />
          <line
            x1="62"
            y1="82"
            x2="65"
            y2="100"
            stroke="#c9566e"
            strokeWidth="3.8"
            strokeLinecap="round"
            style={{ transformOrigin: "62px 82px" }}
            className={walking ? "animate-leg-swing-a" : ""}
          />

          {/* Flowing dress */}
          <path
            d="M52 57 C52 53, 66 53, 66 57 L71 84 Q59 88 47 84 Z"
            fill="#d46880"
          />
          {/* Waist shimmer ribbon */}
          <path d="M51 64 Q59 66 67 64" stroke="#f0d799" strokeWidth="1.8" strokeLinecap="round" />
          {/* Head (much shorter than him — adorably beside his chest/shoulder!) */}
          <g
            style={{
              transformOrigin: "59px 53px",
              transform: showReaction && reaction === "kiss" ? "rotate(-8deg)" : "rotate(0deg)",
              transition: "transform 420ms ease",
            }}
          >
            <circle cx="59" cy="45" r="8" fill="#f7e2d4" />
            {/* Flowing hair */}
            <path
              d="M51 45 C50 35, 68 35, 67 45 C68 51, 69 55, 66 57 C64 53, 63 48, 63 44 C59 41, 54 42, 51 45 Z"
              fill="#31141c"
            />
            {/* Tiny rose hair pin */}
            <circle cx="65" cy="39" r="2.3" fill="#f0d799" />
          </g>
          {/* Arm holding his hand */}
          <path
            d="M53 59 Q49 62 47 64"
            stroke="#e0899c"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        </g>

        {/* Holding hands spark */}
        <circle cx="47" cy="64" r="2.6" fill="#f7e6b2" opacity={walking ? "0.95" : "0.7"} />
      </svg>
    </div>
  );
}

export function Gallery({ photos }: { photos: Photo[] }) {
  const [entered, setEntered] = useState(false);
  const [displayPhotos, setDisplayPhotos] = useState<Photo[]>(photos);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [mounted, setMounted] = useState(false);

  // Couple state inside the gallery hall
  const [coupleIndex, setCoupleIndex] = useState(0);
  const [coupleX, setCoupleX] = useState(145);
  const [walking, setWalking] = useState(false);
  const [facingLeft, setFacingLeft] = useState(false);
  const [showReaction, setShowReaction] = useState(false);
  const [reaction, setReaction] = useState<ReactionKind>("heart");
  const [statusNote, setStatusNote] = useState("Tap any framed memory — we'll walk over together");

  const hallRef = useRef<HTMLDivElement>(null);
  const frameRefs = useRef<Array<HTMLDivElement | null>>([]);
  const walkTimerRef = useRef<number | null>(null);
  const openTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setMounted(true);
    return () => {
      if (walkTimerRef.current !== null) window.clearTimeout(walkTimerRef.current);
      if (openTimerRef.current !== null) window.clearTimeout(openTimerRef.current);
    };
  }, []);

  // Shuffle randomly on the client after mount (avoids SSR hydration mismatch).
  useEffect(() => {
    setDisplayPhotos(photos.length > 1 ? shufflePhotos(photos) : photos);
    setActiveIndex(null);
    setCoupleIndex(0);
  }, [photos]);

  const positionCoupleAt = useCallback((idx: number) => {
    const el = frameRefs.current[idx];
    if (el) {
      setCoupleX(el.offsetLeft + el.offsetWidth / 2);
    }
  }, []);

  useEffect(() => {
    if (!entered) return;
    const id = window.setTimeout(() => positionCoupleAt(coupleIndex), 80);
    window.addEventListener("resize", () => positionCoupleAt(coupleIndex));
    return () => window.clearTimeout(id);
  }, [entered, coupleIndex, positionCoupleAt, displayPhotos.length]);

  const frames =
    displayPhotos.length > 0
      ? displayPhotos.map((photo) => ({ key: photo.id, url: photo.url, caption: (photo.caption ?? "").trim() }))
      : Array.from({ length: MAX_GALLERY_PHOTOS }, (_, i) => ({ key: `empty-${i}`, url: null, caption: "" }));

  const hasLightbox = mounted && activeIndex !== null && displayPhotos.length > 0;
  const activePhoto = hasLightbox && activeIndex !== null ? displayPhotos[activeIndex] : null;
  const activeCaption = (activePhoto?.caption ?? "").trim();

  // Lock background scroll while lightbox is open
  useEffect(() => {
    if (!hasLightbox || activeIndex === null) return;
    const prevOverflow = document.body.style.overflow;
    const prevOverscroll = document.body.style.overscrollBehavior;
    document.body.style.overflow = "hidden";
    document.body.style.overscrollBehavior = "none";

    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setActiveIndex(null);
      if (event.key === "ArrowRight")
        setActiveIndex((prev) => (prev === null ? 0 : (prev + 1) % displayPhotos.length));
      if (event.key === "ArrowLeft")
        setActiveIndex((prev) => (prev === null ? 0 : (prev - 1 + displayPhotos.length) % displayPhotos.length));
    };
    window.addEventListener("keydown", handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.body.style.overscrollBehavior = prevOverscroll;
      window.removeEventListener("keydown", handleKey);
    };
  }, [hasLightbox, activeIndex, displayPhotos.length]);

  const clearTimers = () => {
    if (walkTimerRef.current !== null) window.clearTimeout(walkTimerRef.current);
    if (openTimerRef.current !== null) window.clearTimeout(openTimerRef.current);
  };

  const walkToAndOpen = (idx: number, openAfter: boolean) => {
    clearTimers();
    const el = frameRefs.current[idx];
    if (!el) {
      if (openAfter && frames[idx]?.url) setActiveIndex(idx);
      return;
    }

    // Center the chosen frame smoothly inside the hall
    el.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });

    const nextX = el.offsetLeft + el.offsetWidth / 2;
    const distance = Math.abs(nextX - coupleX);
    const kind = REACTIONS[idx % REACTIONS.length];

    setFacingLeft(nextX < coupleX - 4);
    setReaction(kind);

    if (distance < 12 && coupleIndex === idx) {
      // Already standing right here — quick romantic reaction then open!
      setShowReaction(true);
      setStatusNote(REACTION_TEXT[kind]);
      if (openAfter && frames[idx]?.url) {
        openTimerRef.current = window.setTimeout(() => {
          setShowReaction(false);
          setActiveIndex(idx);
        }, 420);
      }
      return;
    }

    setCoupleIndex(idx);
    setCoupleX(nextX);
    setWalking(true);
    setShowReaction(false);
    setStatusNote(`Walking to memory ${idx + 1}…`);

    const duration = Math.min(950, Math.max(480, distance * 1.6));
    walkTimerRef.current = window.setTimeout(() => {
      setWalking(false);
      setShowReaction(true);
      setStatusNote(REACTION_TEXT[kind]);

      if (openAfter && frames[idx]?.url) {
        openTimerRef.current = window.setTimeout(() => {
          setShowReaction(false);
          setActiveIndex(idx);
        }, 900);
      } else {
        openTimerRef.current = window.setTimeout(() => setShowReaction(false), 1600);
      }
    }, duration);
  };

  const close = () => setActiveIndex(null);
  const showPrev = () => {
    const nextIdx = activeIndex === null ? 0 : (activeIndex - 1 + displayPhotos.length) % displayPhotos.length;
    setActiveIndex(nextIdx);
    setCoupleIndex(nextIdx);
    positionCoupleAt(nextIdx);
  };
  const showNext = () => {
    const nextIdx = activeIndex === null ? 0 : (activeIndex + 1) % displayPhotos.length;
    setActiveIndex(nextIdx);
    setCoupleIndex(nextIdx);
    positionCoupleAt(nextIdx);
  };

  const scrollHall = (dir: -1 | 1) => {
    const target = Math.max(0, Math.min(frames.length - 1, coupleIndex + dir));
    walkToAndOpen(target, false);
  };

  const lightbox =
    hasLightbox && activeIndex !== null && activePhoto
      ? createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Memory viewer"
            className="fixed inset-0 z-[9999] flex h-dvh w-screen items-center justify-center overflow-hidden overscroll-none bg-ink/96 p-4 sm:p-6"
            onClick={close}
          >
            {/* Always pinned to the real viewport top */}
            <div className="absolute inset-x-0 top-0 z-20 flex items-center justify-between px-4 pb-2 pt-[max(1rem,env(safe-area-inset-top))] sm:px-6 sm:pt-5">
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  close();
                }}
                aria-label="Back to gallery"
                className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-full border border-primary/50 bg-card/90 px-4 text-xs font-medium uppercase tracking-[0.22em] text-foreground shadow-lg backdrop-blur-md transition-colors hover:border-primary hover:text-primary active:scale-95"
              >
                <ArrowLeft className="size-4" /> Back
              </button>
              <p className="eyebrow rounded-full bg-card/80 px-3 py-1.5 backdrop-blur-sm">
                {activeIndex + 1} / {displayPhotos.length}
              </p>
            </div>

            {displayPhotos.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    showPrev();
                  }}
                  aria-label="Previous photo"
                  className="absolute left-2.5 top-1/2 z-20 flex size-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-border bg-card/85 text-foreground backdrop-blur-sm transition-colors hover:border-primary hover:text-primary sm:left-5 sm:size-11"
                >
                  <ChevronLeft className="size-5" />
                </button>
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    showNext();
                  }}
                  aria-label="Next photo"
                  className="absolute right-2.5 top-1/2 z-20 flex size-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-border bg-card/85 text-foreground backdrop-blur-sm transition-colors hover:border-primary hover:text-primary sm:right-5 sm:size-11"
                >
                  <ChevronRight className="size-5" />
                </button>
              </>
            )}

            {/* Centered photo only (no scroll) with soft fade behind caption text only */}
            <div className="relative flex max-h-[78dvh] max-w-[92vw] items-center justify-center overflow-hidden rounded-2xl border border-primary/30 shadow-luxe">
              <img
                src={activePhoto.url}
                alt={activeCaption || `Our memory ${activeIndex + 1}`}
                className="block max-h-[78dvh] max-w-[92vw] cursor-zoom-out object-contain"
              />
              {activeCaption && (
                <div className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center px-4">
                  <p className="max-w-[90%] rounded-2xl bg-ink/50 px-4 py-2 text-center font-display text-base italic leading-snug text-foreground backdrop-blur-md sm:text-xl">
                    {activeCaption}
                  </p>
                </div>
              )}
            </div>
          </div>,
          document.body,
        )
      : null;

  /* === 1. GRAND GALLERY ENTRANCE (with arrow trigger & couple preview) === */
  if (!entered) {
    return (
      <div className="mx-auto max-w-2xl">
        <button
          type="button"
          onClick={() => {
            setEntered(true);
            setStatusNote("Tap any framed memory — we'll walk over together");
          }}
          className="group relative flex w-full cursor-pointer flex-col items-center overflow-hidden rounded-3xl border border-primary/40 bg-linear-to-b from-card/90 via-card/70 to-ink/90 px-6 pb-8 pt-10 text-center shadow-luxe backdrop-blur-md transition-all duration-500 hover:border-primary/75"
        >
          {/* Soft museum overhead spotlight */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 h-44 bg-radial from-primary/18 via-transparent to-transparent"
          />

          <p className="eyebrow">Private exhibition</p>
          <h3 className="mt-2 font-queen text-3xl font-medium italic tracking-wide text-gold sm:text-4xl">
            Walk through our memories
          </h3>
          <p className="mt-2 max-w-md text-sm text-muted-foreground">
            Step inside our little gallery together — tap any framed picture and watch us walk right up to it.
          </p>

          {/* Animated tall man & short woman standing by the entrance */}
          <div className="relative mt-6 flex w-full max-w-xs items-end justify-center border-b border-primary/25 pb-2">
            <AnimatedCouple walking={false} facingLeft={false} reaction="heart" showReaction={true} />
          </div>

          <span className="animate-glow mt-7 inline-flex h-13 items-center gap-3 rounded-full bg-gold px-8 text-xs font-medium uppercase tracking-[0.26em] text-primary-foreground transition-opacity group-hover:opacity-95">
            Enter our gallery
            <ArrowRight className="animate-arrow-nudge size-4" />
          </span>
        </button>
      </div>
    );
  }

  /* === 2. INSIDE THE REAL INTERACTIVE GALLERY HALL === */
  return (
    <>
      <div className="animate-rise relative overflow-hidden rounded-3xl border border-primary/35 bg-linear-to-b from-ink via-[#220e14] to-ink shadow-luxe">
        {/* Top bar inside the museum */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-primary/15 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2 text-xs uppercase tracking-[0.24em] text-primary">
            <Heart className="size-3.5 fill-primary" />
            <span>{statusNote}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => scrollHall(-1)}
              aria-label="Walk left"
              className="flex size-9 cursor-pointer items-center justify-center rounded-full border border-border bg-card/70 text-foreground transition-colors hover:border-primary hover:text-primary"
            >
              <ChevronLeft className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollHall(1)}
              aria-label="Walk right"
              className="flex size-9 cursor-pointer items-center justify-center rounded-full border border-border bg-card/70 text-foreground transition-colors hover:border-primary hover:text-primary"
            >
              <ChevronRight className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                clearTimers();
                setEntered(false);
              }}
              className="ml-1 rounded-full border border-border px-3 py-1.5 text-[0.65rem] uppercase tracking-[0.2em] text-muted-foreground transition-colors hover:border-primary hover:text-primary"
            >
              Exit
            </button>
          </div>
        </div>

        {/* Scrollable museum wall + floor track */}
        <div
          ref={hallRef}
          className="relative overflow-x-auto scroll-smooth [scrollbar-width:thin]"
        >
          <div className="relative flex w-max min-w-full items-start gap-8 px-10 pb-36 pt-10 sm:gap-12 sm:px-14 sm:pt-12">
            {/* Soft museum wall floor line */}
            <div
              aria-hidden
              className="pointer-events-none absolute inset-x-0 bottom-24 h-px bg-linear-to-r from-transparent via-primary/40 to-transparent"
            />
            <div
              aria-hidden
              className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-linear-to-t from-ink via-[#1c0a10] to-[#260f16]/80"
            />

            {/* Framed gallery artworks */}
            {frames.map((frame, i) => {
              const isSelected = coupleIndex === i;
              return (
                <div
                  key={frame.key}
                  ref={(node) => {
                    frameRefs.current[i] = node;
                  }}
                  className="relative flex w-60 shrink-0 flex-col items-center sm:w-64"
                >
                  {/* Overhead museum spotlight cone */}
                  <div
                    aria-hidden
                    className={`pointer-events-none absolute -top-10 h-16 w-40 rounded-full blur-2xl transition-opacity duration-500 ${
                      isSelected ? "bg-primary/35 opacity-100" : "bg-primary/20 opacity-50"
                    }`}
                  />

                  <button
                    type="button"
                    onClick={() => walkToAndOpen(i, Boolean(frame.url))}
                    className={`group relative w-full cursor-pointer rounded-xl border-2 bg-[#14070b] p-2.5 shadow-[0_24px_48px_-20px_rgba(0,0,0,0.85)] transition-all duration-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                      isSelected
                        ? "border-primary/80 -translate-y-1 shadow-[0_0_28px_rgba(218,186,118,0.22)]"
                        : "border-primary/30 hover:border-primary/65"
                    }`}
                  >
                    <div className="relative aspect-[4/5] w-full overflow-hidden rounded-lg bg-card/60">
                      {frame.url ? (
                        <img
                          src={frame.url}
                          alt={frame.caption || `Our memory ${i + 1}`}
                          loading="lazy"
                          className="size-full object-cover transition-transform duration-700 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex size-full flex-col items-center justify-center gap-2 text-muted-foreground">
                          <Heart className="size-5 text-primary/60" />
                          <span className="text-[0.6rem] uppercase tracking-[0.3em]">Memory {i + 1}</span>
                        </div>
                      )}
                    </div>
                  </button>

                  {/* Tiny museum plaque beneath each frame */}
                  <div className="mt-3 min-h-10 max-w-[92%] rounded-xl border border-primary/20 bg-ink/70 px-3 py-1.5 text-center backdrop-blur-sm">
                    <p className="text-[0.6rem] uppercase tracking-[0.28em] text-primary/80">
                      {String(i + 1).padStart(2, "0")}
                    </p>
                    {frame.caption && (
                      <p className="mt-0.5 line-clamp-2 font-display text-sm italic leading-snug text-foreground/90">
                        {frame.caption}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}

            {/* The animated tall man & short woman walking right along the gallery floor! */}
            <div
              className="pointer-events-none absolute bottom-3 z-10 -translate-x-1/2"
              style={{
                left: `${coupleX}px`,
                transition: walking ? "left 780ms cubic-bezier(0.22, 1, 0.36, 1)" : "left 300ms ease",
              }}
            >
              <AnimatedCouple
                walking={walking}
                facingLeft={facingLeft}
                reaction={reaction}
                showReaction={showReaction}
              />
            </div>
          </div>
        </div>
      </div>

      {lightbox}
    </>
  );
}
