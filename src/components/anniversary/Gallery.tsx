import { ChevronLeft, ChevronRight, Heart, X } from "lucide-react";
import { useEffect, useState } from "react";

import { MAX_GALLERY_PHOTOS, type Photo } from "@/lib/anniversary";

export function Gallery({ photos }: { photos: Photo[] }) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  // Until the owner adds photos, the ten frames wait empty.
  const frames =
    photos.length > 0
      ? photos.map((photo) => ({ key: photo.id, url: photo.url }))
      : Array.from({ length: MAX_GALLERY_PHOTOS }, (_, i) => ({ key: `empty-${i}`, url: null }));

  const hasLightbox = activeIndex !== null && photos.length > 0;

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
                aria-label={`View memory ${i + 1}`}
                className="block size-full cursor-zoom-in overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <img
                  src={frame.url}
                  alt={`Our memory ${i + 1}`}
                  loading="lazy"
                  className="size-full object-cover transition-transform duration-700 group-hover:scale-105"
                />
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-0 bg-linear-to-t from-ink/50 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                />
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

      {hasLightbox && activeIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Memory viewer"
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/95 p-4 backdrop-blur-md"
          onClick={() => setActiveIndex(null)}
        >
          <button
            type="button"
            onClick={() => setActiveIndex(null)}
            aria-label="Close photo"
            className="absolute right-4 top-4 flex size-11 items-center justify-center rounded-full border border-border bg-card/80 text-foreground transition-colors hover:border-primary hover:text-primary"
          >
            <X className="size-5" />
          </button>

          {photos.length > 1 && (
            <>
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  showPrev();
                }}
                aria-label="Previous photo"
                className="absolute left-3 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-card/80 text-foreground transition-colors hover:border-primary hover:text-primary sm:left-6"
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
                className="absolute right-3 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-card/80 text-foreground transition-colors hover:border-primary hover:text-primary sm:right-6"
              >
                <ChevronRight className="size-5" />
              </button>
            </>
          )}

          <div
            className="flex max-h-[85svh] max-w-4xl flex-col items-center gap-3"
            onClick={(event) => event.stopPropagation()}
          >
            <img
              src={photos[activeIndex].url}
              alt={`Our memory ${activeIndex + 1}`}
              className="max-h-[78svh] w-auto rounded-2xl border border-primary/25 object-contain shadow-luxe"
            />
            <p className="eyebrow">
              Memory {activeIndex + 1} of {photos.length}
            </p>
          </div>
        </div>
      )}
    </>
  );
}
