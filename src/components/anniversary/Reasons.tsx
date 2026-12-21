import { Heart } from "lucide-react";
import { useState } from "react";

import { DEFAULT_REASONS } from "@/lib/anniversary";

export function Reasons({ reasons }: { reasons?: string[] }) {
  const [open, setOpen] = useState<number[]>([]);
  const list = reasons && reasons.length > 0 ? reasons : [...DEFAULT_REASONS];

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
      {list.map((reason, i) => {
        const revealed = open.includes(i);
        return (
          <button
            key={`${i}-${reason.slice(0, 12)}`}
            type="button"
            aria-label={revealed ? reason : `Reveal reason ${i + 1}`}
            onClick={() => setOpen((prev) => (prev.includes(i) ? prev : [...prev, i]))}
            className={`flex min-h-36 flex-col items-center justify-center rounded-2xl border p-4 text-center transition-all duration-500 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring sm:min-h-44 ${
              revealed
                ? "border-primary/50 bg-accent/40 shadow-luxe"
                : "cursor-pointer border-border bg-card/60 hover:border-primary/60 hover:bg-card"
            }`}
          >
            {revealed ? (
              <p className="animate-rise font-display text-lg italic leading-snug text-foreground sm:text-xl">
                {reason}
              </p>
            ) : (
              <>
                <Heart className="size-7 fill-rose text-rose" />
                <span className="mt-3 font-display text-2xl text-gold">{String(i + 1).padStart(2, "0")}</span>
                <span className="mt-1 text-[0.6rem] uppercase tracking-[0.3em] text-muted-foreground">
                  Tap to reveal
                </span>
              </>
            )}
          </button>
        );
      })}
    </div>
  );
}
