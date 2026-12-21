import { Heart } from "lucide-react";
import { useState } from "react";

const REASONS = [
  "The way you laugh before you finish the joke.",
  "How every ordinary day feels softer with you in it.",
  "You believe in me, even on the days I don't.",
  "Your hand finding mine without looking.",
  "The way you make any place feel like home.",
  "Because with you, I am the best version of me.",
];

export function Reasons() {
  const [open, setOpen] = useState<number[]>([]);

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
      {REASONS.map((reason, i) => {
        const revealed = open.includes(i);
        return (
          <button
            key={reason}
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
