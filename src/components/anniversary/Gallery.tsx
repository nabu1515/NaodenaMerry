import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Expand,
  Heart,
  X,
} from "lucide-react";
import { useEffect, useRef, useState, type TouchEvent } from "react";
import { createPortal } from "react-dom";

import { DEFAULT_SECRET_NOTE, MAX_GALLERY_PHOTOS, type Photo, type SecretNote } from "@/lib/anniversary";
import { LoveQuestionRoom } from "./LoveQuestionRoom";
import { MuseumCouple } from "./MuseumCouple";

function shufflePhotos(items: Photo[]): Photo[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

type Stage = "intro" | "corridor" | "finale";

export function Gallery({
  photos,
  secretNote = DEFAULT_SECRET_NOTE,
}: {
  photos: Photo[];
  secretNote?: SecretNote;
}) {
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [stage, setStage] = useState<Stage>("intro");
  const [displayPhotos, setDisplayPhotos] = useState<Photo[]>(photos);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [moving, setMoving] = useState(false);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    setDisplayPhotos(photos.length > 1 ? shufflePhotos(photos) : photos);
    setCurrentIdx(0);
    setLightboxIdx(null);
  }, [photos]);

  const items =
    displayPhotos.length > 0
      ? displayPhotos.map((p) => ({ key: p.id, url: p.url, caption: (p.caption ?? "").trim() }))
      : Array.from({ length: Math.min(6, MAX_GALLERY_PHOTOS) }, (_, i) => ({
          key: `empty-${i}`,
          url: null as string | null,
          caption: `Memory ${i + 1}`,
        }));

  // Lock page scrolling while 3D museum or lightbox is open
  useEffect(() => {
    if (!open && lightboxIdx === null) return;
    const prevOverflow = document.body.style.overflow;
    const prevOverscroll = document.body.style.overscrollBehavior;
    document.body.style.overflow = "hidden";
    document.body.style.overscrollBehavior = "none";

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (lightboxIdx !== null) setLightboxIdx(null);
        else setOpen(false);
      }
      if (stage === "corridor" && lightboxIdx === null) {
        if (e.key === "ArrowRight") goTo(Math.min(items.length - 1, currentIdx + 1));
        if (e.key === "ArrowLeft") goTo(Math.max(0, currentIdx - 1));
      }
      if (lightboxIdx !== null && displayPhotos.length > 0) {
        if (e.key === "ArrowRight") setLightboxIdx((prev) => (prev === null ? 0 : (prev + 1) % displayPhotos.length));
        if (e.key === "ArrowLeft")
          setLightboxIdx((prev) => (prev === null ? 0 : (prev - 1 + displayPhotos.length) % displayPhotos.length));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.body.style.overscrollBehavior = prevOverscroll;
      window.removeEventListener("keydown", onKey);
    };
  });

  const goTo = (nextIdx: number) => {
    if (nextIdx === currentIdx) return;
    setMoving(true);
    setCurrentIdx(nextIdx);
    window.setTimeout(() => setMoving(false), 620);
  };

  const handleTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const dx = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(dx) < 42) return;
    if (dx < 0) {
      if (currentIdx < items.length - 1) goTo(currentIdx + 1);
      else setStage("finale");
    } else if (currentIdx > 0) {
      goTo(currentIdx - 1);
    }
  };

  const enterMuseum = () => {
    setStage("intro");
    setCurrentIdx(0);
    setLightboxIdx(null);
    setOpen(true);
  };

  const exitMuseum = () => {
    setLightboxIdx(null);
    setOpen(false);
  };

  const activeItem = items[currentIdx];
  const isLast = currentIdx === items.length - 1;
  const activeLightboxPhoto = lightboxIdx !== null ? displayPhotos[lightboxIdx] : null;
  const activeLightboxCaption = (activeLightboxPhoto?.caption ?? "").trim();

  /* === 1. FULL-SCREEN SINGLE-PHOTO VIEWER (Portal, zero scroll) === */
  const lightboxPortal =
    mounted && activeLightboxPhoto && lightboxIdx !== null
      ? createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Memory viewer"
            className="fixed inset-0 z-[10000] flex h-dvh w-screen items-center justify-center overflow-hidden overscroll-none bg-ink/96 p-4 sm:p-6"
            onClick={() => setLightboxIdx(null)}
          >
            <div className="absolute inset-x-0 top-0 z-20 flex items-center justify-between px-4 pb-2 pt-[max(1rem,env(safe-area-inset-top))] sm:px-6 sm:pt-5">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxIdx(null);
                }}
                className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-full border border-primary/50 bg-card/90 px-4 text-xs font-medium uppercase tracking-[0.22em] text-foreground shadow-lg backdrop-blur-md transition-colors hover:border-primary hover:text-primary"
              >
                <ArrowLeft className="size-4" /> Back
              </button>
              <p className="eyebrow rounded-full bg-card/80 px-3 py-1.5 backdrop-blur-sm">
                {lightboxIdx + 1} / {displayPhotos.length}
              </p>
            </div>

            {displayPhotos.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setLightboxIdx((prev) => (prev === null ? 0 : (prev - 1 + displayPhotos.length) % displayPhotos.length));
                  }}
                  aria-label="Previous photo"
                  className="absolute left-2.5 top-1/2 z-20 flex size-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-border bg-card/85 text-foreground backdrop-blur-sm hover:border-primary hover:text-primary sm:left-5 sm:size-11"
                >
                  <ChevronLeft className="size-5" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setLightboxIdx((prev) => (prev === null ? 0 : (prev + 1) % displayPhotos.length));
                  }}
                  aria-label="Next photo"
                  className="absolute right-2.5 top-1/2 z-20 flex size-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-border bg-card/85 text-foreground backdrop-blur-sm hover:border-primary hover:text-primary sm:right-5 sm:size-11"
                >
                  <ChevronRight className="size-5" />
                </button>
              </>
            )}

            <div className="relative flex max-h-[78dvh] max-w-[92vw] items-center justify-center overflow-hidden rounded-2xl border border-primary/30 shadow-luxe">
              <img
                src={activeLightboxPhoto.url}
                alt={activeLightboxCaption || `Our memory ${lightboxIdx + 1}`}
                className="block max-h-[78dvh] max-w-[92vw] cursor-zoom-out object-contain"
              />
              {activeLightboxCaption && (
                <div className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center px-4">
                  <p className="max-w-[90%] rounded-2xl bg-ink/50 px-4 py-2 text-center font-display text-base italic leading-snug text-foreground backdrop-blur-md sm:text-xl">
                    {activeLightboxCaption}
                  </p>
                </div>
              )}
            </div>
          </div>,
          document.body,
        )
      : null;

  /* === 2. FULL-SCREEN 3D MUSEUM EXPERIENCE (Mobile-First Portal) === */
  const museumPortal =
    mounted && open
      ? createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="3D Memory Museum"
            className="fixed inset-0 z-[9990] h-dvh w-screen overflow-hidden overscroll-none bg-[#16080d]"
          >
            {/* === STAGE A: OPENING HALL — KNEELING ROSE MOMENT === */}
            {stage === "intro" && (
              <div className="relative flex h-full w-full flex-col overflow-hidden bg-linear-to-b from-[#1a0a10] via-[#efe7dd] to-[#e6dcd0]">
                <div className="relative z-20 flex h-14 shrink-0 items-center justify-between bg-[#1c0a12] px-4 pt-[env(safe-area-inset-top)] sm:h-16 sm:px-6">
                  <span className="eyebrow">2027 Anniversary</span>
                  <button
                    type="button"
                    onClick={exitMuseum}
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-primary/40 bg-card/80 px-3.5 text-[0.65rem] uppercase tracking-[0.22em] text-foreground hover:border-primary hover:text-primary"
                  >
                    <X className="size-3.5" /> Close
                  </button>
                </div>

                <div className="relative flex flex-1 flex-col items-center justify-end overflow-hidden bg-linear-to-b from-[#eae1d6] via-[#f2ebe2] to-[#dfd3c4]">
                  {/* Burgundy accent edges */}
                  <div aria-hidden className="absolute inset-y-0 left-0 w-4 bg-linear-to-b from-[#4a1126] to-[#340a1a] sm:w-[10%]" />
                  <div aria-hidden className="absolute inset-y-0 left-4 w-3 bg-linear-to-r from-[#611a34] to-[#3a0d1e] shadow-md sm:left-[10%] sm:w-5" />
                  <div aria-hidden className="absolute inset-y-0 right-0 w-4 bg-linear-to-b from-[#4a1126] to-[#340a1a] sm:w-[10%]" />
                  <div aria-hidden className="absolute inset-y-0 right-4 w-3 bg-linear-to-l from-[#611a34] to-[#3a0d1e] shadow-md sm:right-[10%] sm:w-5" />
                  {/* Gold baseboard */}
                  <div aria-hidden className="absolute inset-x-0 bottom-[32%] h-2 bg-linear-to-r from-[#8f6e33] via-[#d9ba76] to-[#8f6e33]" />

                  {/* Balanced framed memory previews centered above the couple */}
                  <div className="pointer-events-none absolute inset-x-0 top-[7%] flex items-center justify-center gap-4 px-8 sm:top-[9%] sm:gap-10">
                    {items.slice(0, 2).map((frame) => (
                      <div
                        key={frame.key}
                        className="w-[34vw] max-w-[160px] overflow-hidden rounded-sm border-4 border-[#c9a45c] bg-white p-1.5 shadow-[0_18px_40px_rgba(40,18,25,0.28)] sm:max-w-[195px]"
                      >
                        <div className="aspect-[4/5] w-full overflow-hidden bg-[#2b1019]">
                          {frame.url ? (
                            <img src={frame.url} alt="" className="size-full object-cover" />
                          ) : (
                            <div className="flex size-full items-center justify-center">
                              <Heart className="size-6 text-primary/70" />
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Marble floor */}
                  <div aria-hidden className="absolute inset-x-0 bottom-0 h-[32%] bg-linear-to-b from-[#f7f0e6] to-[#e9dece]" />

                  {/* Kneeling tall man presenting red roses to short woman */}
                  <div className="relative z-10 mb-[22%] flex flex-col items-center sm:mb-[12%]">
                    <MuseumCouple pose="kneel" className="scale-95 sm:scale-120" />
                  </div>

                  {/* Bottom action overlay */}
                  <div className="absolute inset-x-0 bottom-0 z-20 flex flex-col items-center gap-3 bg-linear-to-t from-ink/90 via-ink/60 to-transparent px-5 pb-[max(1.2rem,env(safe-area-inset-bottom))] pt-8 text-center">
                    <p className="font-display text-lg italic text-foreground sm:text-2xl">
                      “For the one who turned every day into a memory.”
                    </p>
                    <button
                      type="button"
                      onClick={() => setStage("corridor")}
                      className="animate-glow inline-flex h-12 cursor-pointer items-center gap-2.5 rounded-full bg-gold px-7 text-xs font-medium uppercase tracking-[0.24em] text-primary-foreground shadow-lg transition-opacity hover:opacity-95"
                    >
                      Enter our gallery
                      <ArrowRight className="animate-arrow-nudge size-4" />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* === STAGE B: MOBILE-FIRST 3D GALLERY CORRIDOR === */}
            {stage === "corridor" && (
              <div
                className="relative flex h-full w-full flex-col overflow-hidden bg-linear-to-b from-[#17070d] via-[#ece2d5] to-[#e5d9c9]"
                onTouchStart={handleTouchStart}
                onTouchEnd={handleTouchEnd}
              >
                {/* Dark museum ceiling strip */}
                <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[15%] bg-linear-to-b from-[#17070d] via-[#260d17] to-[#3d1122]" />

                {/* Left & Right 3D angled burgundy wall pilasters for real museum depth */}
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-y-0 left-0 w-[9%] bg-linear-to-r from-[#3f0e21] via-[#5c1730] to-[#cfc2b2] shadow-xl sm:w-[14%]"
                />
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-y-0 right-0 w-[9%] bg-linear-to-l from-[#3f0e21] via-[#5c1730] to-[#cfc2b2] shadow-xl sm:w-[14%]"
                />

                {/* Gold ceiling & baseboard lines */}
                <div aria-hidden className="pointer-events-none absolute inset-x-0 top-[15%] h-1.5 bg-linear-to-r from-[#8f6e33] via-[#e4c986] to-[#8f6e33]" />
                <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-[28%] h-2 bg-linear-to-r from-[#8f6e33] via-[#d9ba76] to-[#8f6e33]" />

                {/* Warm cream marble perspective floor */}
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-[28%] bg-linear-to-b from-[#efe5d8] via-[#f7efe4] to-[#dfd0be]"
                >
                  <div
                    className="mx-auto h-full w-[56%] bg-linear-to-b from-[#5d152e]/12 via-[#e2c997]/15 to-transparent"
                    style={{ clipPath: "polygon(28% 0%, 72% 0%, 100% 100%, 0% 100%)" }}
                  />
                </div>

                {/* Top navigation bar */}
                <div className="relative z-30 flex items-center justify-between px-4 pb-2 pt-[max(0.85rem,env(safe-area-inset-top))] sm:px-6">
                  <button
                    type="button"
                    onClick={() => setStage("intro")}
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-primary/45 bg-ink/85 px-3.5 text-[0.68rem] uppercase tracking-[0.2em] text-foreground backdrop-blur-sm hover:border-primary hover:text-primary"
                  >
                    <ArrowLeft className="size-3.5" /> Intro
                  </button>
                  <span className="eyebrow rounded-full bg-ink/85 px-3.5 py-1.5 backdrop-blur-sm">
                    {currentIdx + 1} / {items.length}
                  </span>
                  <button
                    type="button"
                    onClick={exitMuseum}
                    className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-full border border-border bg-ink/80 px-3 text-[0.65rem] uppercase tracking-[0.2em] text-muted-foreground backdrop-blur-sm hover:border-primary hover:text-primary"
                  >
                    <X className="size-3.5" /> Exit
                  </button>
                </div>

                {/* === 3D PERSPECTIVE ART WALL (active frame dead-center, neighbors angled on 3D side walls!) === */}
                <div
                  className="relative z-10 flex flex-1 flex-col items-center justify-center overflow-hidden pb-[24%] pt-2 sm:pb-[16%]"
                  style={{ perspective: "1100px" }}
                >
                  <div className="relative flex h-[340px] w-full items-center justify-center sm:h-[400px]" style={{ transformStyle: "preserve-3d" }}>
                    {items.map((item, i) => {
                      const offset = i - currentIdx;
                      if (Math.abs(offset) > 2) return null;

                      const isActive = offset === 0;
                      const tx = offset * (typeof window !== "undefined" && window.innerWidth < 640 ? 225 : 310);
                      const tz = isActive ? 40 : -Math.abs(offset) * 170;
                      const ry = isActive ? 0 : offset < 0 ? 34 : -34;
                      const scale = isActive ? 1 : Math.abs(offset) === 1 ? 0.78 : 0.6;
                      const opacity = isActive ? 1 : Math.abs(offset) === 1 ? 0.62 : 0.25;

                      return (
                        <div
                          key={item.key}
                          style={{
                            position: "absolute",
                            transform: `translate3d(${tx}px, 0, ${tz}px) rotateY(${ry}deg) scale(${scale})`,
                            opacity,
                            zIndex: 10 - Math.abs(offset),
                            transition: "transform 680ms cubic-bezier(0.22, 1, 0.36, 1), opacity 500ms ease",
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              if (isActive && item.url) setLightboxIdx(i);
                              else goTo(i);
                            }}
                            className={`group relative block w-[68vw] max-w-[268px] cursor-pointer overflow-hidden rounded-sm border-[6px] bg-white p-1.5 shadow-[0_22px_50px_rgba(35,14,22,0.45)] transition-colors sm:w-[270px] sm:max-w-[290px] sm:border-[8px] sm:p-2 ${
                              isActive ? "border-[#d8b873] ring-2 ring-primary/40" : "border-[#b58f48]"
                            }`}
                          >
                            <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#2b1019]">
                              {item.url ? (
                                <img
                                  src={item.url}
                                  alt={item.caption || `Memory ${i + 1}`}
                                  className="size-full object-cover"
                                />
                              ) : (
                                <div className="flex size-full items-center justify-center">
                                  <Heart className="size-8 text-primary/70" />
                                </div>
                              )}
                            </div>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Tall man & short woman standing cleanly ON the marble floor admiring the centered picture! */}
                <div
                  className="pointer-events-none absolute bottom-[18%] left-1/2 z-20 transition-transform duration-500 ease-out sm:bottom-[16%]"
                  style={{
                    transform: `translateX(${currentIdx % 2 === 0 ? "-54%" : "-46%"})`,
                  }}
                >
                  <MuseumCouple
                    pose="walk-away"
                    walking={moving}
                    hasBouquet={true}
                    className="scale-[0.66] sm:scale-[0.82]"
                  />
                </div>

                {/* === BOTTOM SUBTITLE PLAQUE + CONTROLS === */}
                <div className="absolute inset-x-0 bottom-0 z-30 flex flex-col items-center gap-2.5 bg-linear-to-t from-ink/90 via-ink/60 to-transparent px-4 pb-[max(0.9rem,env(safe-area-inset-bottom))] pt-8">
                  <div className="w-full max-w-lg rounded-xl bg-ink/80 px-4 py-2.5 text-center shadow-lg backdrop-blur-md">
                    <p className="font-display text-xs uppercase tracking-[0.26em] text-primary">
                      Memory {String(currentIdx + 1).padStart(2, "0")}
                    </p>
                    <p className="mt-0.5 line-clamp-2 font-display text-base italic leading-snug text-foreground sm:text-lg">
                      {activeItem?.caption || "Every little moment with you becomes a story I treasure forever."}
                    </p>
                  </div>

                  {/* Dot progress indicator */}
                  <div className="flex items-center gap-1.5">
                    {items.map((item, i) => (
                      <button
                        key={item.key}
                        type="button"
                        aria-label={`Go to memory ${i + 1}`}
                        onClick={() => goTo(i)}
                        className={`h-1.5 cursor-pointer rounded-full transition-all ${
                          i === currentIdx ? "w-5 bg-primary" : "w-1.5 bg-foreground/35"
                        }`}
                      />
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      disabled={currentIdx === 0}
                      onClick={() => goTo(Math.max(0, currentIdx - 1))}
                      className="inline-flex h-10 cursor-pointer items-center gap-1 rounded-full border border-primary/35 bg-ink/85 px-3.5 text-[0.7rem] uppercase tracking-[0.2em] text-foreground backdrop-blur-sm transition-colors hover:border-primary disabled:opacity-40"
                    >
                      <ChevronLeft className="size-4" /> Prev
                    </button>

                    {activeItem?.url && (
                      <button
                        type="button"
                        onClick={() => setLightboxIdx(currentIdx)}
                        className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full border border-primary/45 bg-card/90 px-3.5 text-[0.7rem] uppercase tracking-[0.2em] text-primary backdrop-blur-sm hover:border-primary"
                      >
                        <Expand className="size-3.5" /> Zoom
                      </button>
                    )}

                    {!isLast ? (
                      <button
                        type="button"
                        onClick={() => goTo(currentIdx + 1)}
                        className="inline-flex h-10 cursor-pointer items-center gap-1 rounded-full bg-gold px-5 text-[0.7rem] font-medium uppercase tracking-[0.22em] text-primary-foreground shadow-lg hover:opacity-95"
                      >
                        Next <ChevronRight className="size-4" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setStage("finale")}
                        className="animate-glow inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full bg-gold px-5 text-[0.7rem] font-medium uppercase tracking-[0.2em] text-primary-foreground shadow-lg hover:opacity-95"
                      >
                        2027 Anniversary <ArrowRight className="size-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* === STAGE C: 2027 ANNIVERSARY ROOM + FROSTED LOVE LETTER === */}
            {stage === "finale" && (
              <LoveQuestionRoom
                secretNote={secretNote}
                onBackToGallery={() => setStage("corridor")}
                onExit={exitMuseum}
              />
            )}
          </div>,
          document.body,
        )
      : null;

  /* === CLOSED ENTRANCE CARD ON THE MAIN PAGE === */
  return (
    <>
      <div className="mx-auto max-w-2xl">
        <button
          type="button"
          onClick={enterMuseum}
          className="group relative flex w-full cursor-pointer flex-col items-center overflow-hidden rounded-3xl border border-primary/40 bg-linear-to-b from-[#efe7dd]/15 via-card/80 to-ink/95 px-6 pb-8 pt-10 text-center shadow-luxe backdrop-blur-md transition-all duration-500 hover:border-primary/80"
        >
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 h-44 bg-radial from-primary/20 via-transparent to-transparent"
          />
          <p className="eyebrow">Private 3D exhibition</p>
          <h3 className="mt-2 font-queen text-3xl font-medium italic tracking-wide text-gold sm:text-4xl">
            Step inside our museum
          </h3>
          <p className="mt-2 max-w-md text-sm text-muted-foreground">
            Walk with us through a 3D gallery of our favourite memories — with a special surprise waiting at the end.
          </p>

          <div className="relative mt-6 flex w-full max-w-xs items-end justify-center border-b border-primary/25 pb-2">
            <MuseumCouple pose="kneel" className="scale-[0.82]" />
          </div>

          <span className="animate-glow mt-6 inline-flex h-13 items-center gap-3 rounded-full bg-gold px-8 text-xs font-medium uppercase tracking-[0.26em] text-primary-foreground transition-opacity group-hover:opacity-95">
            Enter our 3D gallery
            <ArrowRight className="animate-arrow-nudge size-4" />
          </span>
        </button>
      </div>

      {museumPortal}
      {lightboxPortal}
    </>
  );
}
