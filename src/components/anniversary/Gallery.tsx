import { ArrowLeft, ChevronLeft, ChevronRight, Heart } from "lucide-react";
import { useEffect, useState } from "react";

import { MAX_GALLERY_PHOTOS, type Photo } from "@/lib/anniversary";

export function Gallery({ photos }: { photos: Photo[] }) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  // Until the owner adds photos, the ten frames wait empty.
  const frames =
    photos.length > 0
      ? photos.map((photo) => ({ key: photo.id, url: photo.url, caption: (photo.caption ?? "").trim() }))
      : Array.from({ length: MAX_GALLERY_PHOTOS }, (_, i) => ({ key: `empty-${i}`, url: null, caption: "" }));

  const hasLightbox = activeIndex !== null && photos.length > 0;
  const activePhoto = hasLightbox && activeIndex !== null ? photos[activeIndex] : null;
  const activeCaption = (activePhoto?.caption ?? "").trim();

  useEffect(() => {
    if (!hasLightbox || activeIndex === null) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setActiveIndex(null);
      if (event.key === "ArrowRight") setActiveIndex((prev) => (prev === null ? 0 : (prev + 1) % photos.length));
      if (event.key === "ArrowLeft")
        setActiveIndex((prev) => (prev === null ? 0 : (prev - 1 + photos.length) % photos.length));
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [hasLightbox, activeIndex, photos.length]);

  const showPrev = () => setActiveIndex((prev) => (prev === null ? 0 : (prev - 1 + photos.length) % photos.length));
  const showNext = () => setActiveIndex((prev) => (prev === null ? 0 : (prev + 1) % photos.length));

  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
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
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-0 bg-linear-to-t from-ink/85 via-ink/20 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                />
                {frame.caption && (
                  <span className="pointer-events-none absolute inset-x-0 bottom-0 translate-y-2 p-3 opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
                    <span className="line-clamp-2 font-display text-sm italic leading-snug text-foreground sm:text-base">
                      {frame.caption}
                    </span>
                  </span>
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
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-ink/95 p-4 backdrop-blur-md"
          onClick={() => setActiveIndex(null)}
        >
          {/* Top bar with clear Back button */}
          <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between p-4 sm:p-6">
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                setActiveIndex(null);
              }}
              aria-label="Back to gallery"
              className="inline-flex h-10 items-center gap-2 rounded-full border border-primary/35 bg-card/85 px-4 text-xs font-medium uppercase tracking-[0.22em] text-foreground backdrop-blur-sm transition-colors hover:border-primary hover:text-primary"
            >
              <ArrowLeft className="size-4" /> Back
            </button>
            <p className="eyebrow">
              {activeIndex + 1} / {photos.length}
            </p>
          </div>

          {photos.length > 1 && (
            <>
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  showPrev();
                }}
                aria-label="Previous photo"
                className="absolute left-3 top-1/2 z-10 flex size-11 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-card/80 text-foreground transition-colors hover:border-primary hover:text-primary sm:left-6"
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
                className="absolute right-3 top-1/2 z-10 flex size-11 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-card/80 text-foreground transition-colors hover:border-primary hover:text-primary sm:right-6"
              >
                <ChevronRight className="size-5" />
              </button>
            </>
          )}

          {/* 2nd touch/click directly on the photo closes it back to the gallery */}
          <div className="relative flex max-h-[82svh] max-w-4xl flex-col items-center justify-center">
            <div className="relative overflow-hidden rounded-2xl border border-primary/25 shadow-luxe">
              <img
                src={activePhoto.url}
                alt={activeCaption || `Our memory ${activeIndex + 1}`}
                className="max-h-[76svh] w-auto cursor-zoom-out object-contain"
              />
              {activeCaption && (
                <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-linear-to-t from-ink/90 via-ink/60 to-transparent px-5 pb-4 pt-12 text-center">
                  <p className="font-display text-lg italic leading-snug text-foreground sm:text-2xl">
                    {activeCaption}
                  </p>
                </div>
              )}
            </div>
            <p className="mt-3 text-[0.65rem] uppercase tracking-[0.26em] text-muted-foreground">
              Tap photo again or Back to close
            </p>
          </div>
        </div>
      )}
    </>
  );
}
