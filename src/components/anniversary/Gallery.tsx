import { Heart } from "lucide-react";

import { MAX_GALLERY_PHOTOS, type Photo } from "@/lib/anniversary";

export function Gallery({ photos }: { photos: Photo[] }) {
  // Until the owner adds photos, the ten frames wait empty.
  const frames =
    photos.length > 0
      ? photos.map((photo) => ({ key: photo.id, url: photo.url }))
      : Array.from({ length: MAX_GALLERY_PHOTOS }, (_, i) => ({ key: `empty-${i}`, url: null }));

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
      {frames.map((frame, i) => (
        <div
          key={frame.key}
          className={`relative overflow-hidden rounded-2xl border border-border bg-card/60 shadow-luxe ${
            i % 3 === 0 ? "aspect-[3/4]" : "aspect-square"
          }`}
        >
          {frame.url ? (
            <img
              src={frame.url}
              alt={`Our memory ${i + 1}`}
              loading="lazy"
              className="size-full object-cover transition-transform duration-700 hover:scale-105"
            />
          ) : (
            <div className="flex size-full flex-col items-center justify-center gap-2 text-muted-foreground">
              <Heart className="size-5 text-primary/60" />
              <span className="text-[0.6rem] uppercase tracking-[0.3em]">Memory {i + 1}</span>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
