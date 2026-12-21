import { ArrowLeft, ChevronLeft, ChevronRight, Heart } from "lucide-react";
import { useEffect, useState } from "react";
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

export function Gallery({ photos }: { photos: Photo[] }) {
  const [displayPhotos, setDisplayPhotos] = useState<Photo[]>(photos);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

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

  const hasLightbox = mounted && activeIndex !== null && displayPhotos.length > 0;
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

  const close = () => setActiveIndex(null);
  const showPrev = () =>
    setActiveIndex((prev) => (prev === null ? 0 : (prev - 1 + displayPhotos.length) % displayPhotos.length));
  const showNext = () =>
    setActiveIndex((prev) => (prev === null ? 0 : (prev + 1) % displayPhotos.length));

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
            {/* Pinned to the real viewport top — never hidden off-screen */}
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

            {/* Centered photo only (no scroll) with soft fade only behind the caption text */}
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
                {/* Soft fade ONLY behind the description text — not covering the whole picture */}
                {frame.caption && (
                  <span className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center px-3 opacity-100 transition-all duration-300 sm:translate-y-2 sm:opacity-0 sm:group-hover:translate-y-0 sm:group-hover:opacity-100">
                    <span className="line-clamp-3 max-w-full rounded-2xl bg-ink/45 px-3.5 py-1.5 text-center font-display text-base italic leading-snug text-foreground backdrop-blur-md sm:line-clamp-2 sm:text-sm">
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

      {lightbox}
    </>
  );
}
