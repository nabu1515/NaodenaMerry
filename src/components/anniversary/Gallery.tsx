import { ArrowLeft, ChevronLeft, ChevronRight, Heart } from "lucide-react";
import { useEffect, useState } from "react";

import { MAX_GALLERY_PHOTOS, type Photo } from "@/lib/anniversary";

function shufflePhotos(items: Photo[]): Photo[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function Gallery({ photos }: { photos: Photo[] }) {
  const [displayPhotos, setDisplayPhotos] = useState<Photo[]>(photos);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  // Shuffle randomly on the client after mount (avoids SSR hydration mismatch).
  useEffect(() => {
    setDisplayPhotos(photos.length > 1 ? shufflePhotos(photos) : photos);
    setActiveIndex(null);
  }, [photos]);

  // Until the owner adds photos, the ten frames wait empty.
  const frames =
    displayPhotos.length > 0
      ? displayPhotos.map((photo) => ({ key: photo.id, url: photo.url, caption: (photo.caption ?? "").trim() }))
      : Array.from({ length: MAX_GALLERY_PHOTOS }, (_, i) => ({ key: `empty-${i}`, url: null, caption: "" }));

  const hasLightbox = activeIndex !== null && displayPhotos.length > 0;
  const activePhoto = hasLightbox && activeIndex !== null ? displayPhotos[activeIndex] : null;
  const activeCaption = (activePhoto?.caption ?? "").trim();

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

  const showPrev = () =>
    setActiveIndex((prev) => (prev === null ? 0 : (prev - 1 + displayPhotos.length) % displayPhotos.length));
  const showNext = () =>
    setActiveIndex((prev) => (prev === null ? 0 : (prev + 1) % displayPhotos.length));

  return (
    <>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-4 md:grid-cols-3 lg:grid-cols-5">
        {frames.map((frame, i) => (
          <div
            key={frame.key}
            className="group relative aspect-[4/5] overflow-hidden rounded-2xl border border-border bg-card/60 shadow-luxe"
          >
            {frame.url ? (
              <button
                type="button"
                onClick={() => setActiveIndex(i)}
                aria-label={frame.caption ? `View memory ${i + 1}: ${frame.caption}` : `View memory ${i + 1}`}
                className="relative block size-full cursor-zoom-in overflow-hidden text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <img
                  src={frame.url}
                  alt={frame.caption || `Our memory ${i + 1}`}
                  loading="lazy"
                  className="size-full object-cover transition-transform duration-700 group-hover:scale-105"
                />
                {/* Always visible inside each photo on phone; smooth hover reveal on desktop */}
                {frame.caption && (
                  <>
                    <span
                      aria-hidden
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-linear-to-t from-ink/90 via-ink/50 to-transparent opacity-100 transition-opacity duration-300 sm:opacity-0 sm:group-hover:opacity-100"
                    />
                    <span className="pointer-events-none absolute inset-x-0 bottom-0 translate-y-0 p-4 opacity-100 transition-all duration-300 sm:translate-y-2 sm:p-3 sm:opacity-0 sm:group-hover:translate-y-0 sm:group-hover:opacity-100">
                      <span className="line-clamp-3 font-display text-lg italic leading-snug text-foreground sm:line-clamp-2 sm:text-base">
                        {frame.caption}
                      </span>
                    </span>
                  </>
                )}
              </button>
            ) : (
              <div className="flex size-full flex-col items-center justify-center gap-2 text-muted-foreground">
                <Heart className="size-5 text-primary/60" />
                <span className="text-[0.6rem] uppercase tracking-[0.3em]">Memory {i + 1}</span>
              </div>
            )}
          </div>
        ))}
      </div>

      {hasLightbox && activeIndex !== null && activePhoto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Memory viewer"
          className="fixed inset-0 z-50 flex h-dvh w-screen items-center justify-center overflow-hidden overscroll-none bg-ink p-3 sm:p-6"
          onClick={() => setActiveIndex(null)}
        >
          {/* Floating top Back button + counter */}
          <div className="absolute inset-x-0 top-0 z-20 flex items-center justify-between p-3 sm:p-5">
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                setActiveIndex(null);
              }}
              aria-label="Back to gallery"
              className="inline-flex h-10 items-center gap-2 rounded-full border border-primary/40 bg-card/90 px-4 text-xs font-medium uppercase tracking-[0.22em] text-foreground backdrop-blur-sm transition-colors hover:border-primary hover:text-primary"
            >
              <ArrowLeft className="size-4" /> Back
            </button>
            <p className="eyebrow rounded-full bg-ink/70 px-3 py-1 backdrop-blur-sm">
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
                className="absolute left-2 top-1/2 z-20 flex size-10 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-card/85 text-foreground backdrop-blur-sm transition-colors hover:border-primary hover:text-primary sm:left-5 sm:size-11"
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
                className="absolute right-2 top-1/2 z-20 flex size-10 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-card/85 text-foreground backdrop-blur-sm transition-colors hover:border-primary hover:text-primary sm:right-5 sm:size-11"
              >
                <ChevronRight className="size-5" />
              </button>
            </>
          )}

          {/* Only this picture, fitted 100% inside the visible screen — zero scroll needed */}
          <div className="relative flex max-h-[82dvh] max-w-[94vw] items-center justify-center overflow-hidden rounded-2xl border border-primary/30 shadow-luxe">
            <img
              src={activePhoto.url}
              alt={activeCaption || `Our memory ${activeIndex + 1}`}
              className="block max-h-[82dvh] max-w-[94vw] cursor-zoom-out object-contain"
            />
            {activeCaption && (
              <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-linear-to-t from-ink/90 via-ink/60 to-transparent px-4 pb-3.5 pt-10 text-center">
                <p className="font-display text-base italic leading-snug text-foreground sm:text-xl">
                  {activeCaption}
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
