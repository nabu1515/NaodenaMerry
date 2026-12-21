import { Heart, Sparkles } from "lucide-react";
import { useState } from "react";

import type { SecretNote } from "@/lib/anniversary";

const BURST_HEARTS = [
  { tx: "-86px", ty: "-68px", delay: "0s", size: "size-4" },
  { tx: "-48px", ty: "-96px", delay: "0.06s", size: "size-3.5" },
  { tx: "-10px", ty: "-112px", delay: "0.1s", size: "size-5" },
  { tx: "32px", ty: "-94px", delay: "0.04s", size: "size-3.5" },
  { tx: "78px", ty: "-72px", delay: "0.08s", size: "size-4" },
  { tx: "-64px", ty: "-28px", delay: "0.14s", size: "size-3" },
  { tx: "66px", ty: "-30px", delay: "0.12s", size: "size-3" },
] as const;

export function SecretEnvelope({ note }: { note: SecretNote }) {
  const [open, setOpen] = useState(false);
  const [burstKey, setBurstKey] = useState(0);

  const handleOpen = () => {
    setOpen(true);
    setBurstKey((prev) => prev + 1);
  };

  return (
    <div className="mx-auto mt-10 max-w-xl">
      {!open ? (
        <button
          type="button"
          onClick={handleOpen}
          className="group relative flex w-full flex-col items-center justify-center overflow-hidden rounded-3xl border border-primary/35 bg-card/75 px-6 py-10 text-center shadow-luxe backdrop-blur-sm transition-all duration-500 hover:border-primary/70 hover:bg-card"
        >
          {/* Decorative envelope flap lines */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 h-24 border-b border-primary/15 bg-linear-to-b from-primary/10 to-transparent"
            style={{ clipPath: "polygon(0 0, 100% 0, 50% 100%)" }}
          />
          <Sparkles aria-hidden className="mb-3 size-4 text-primary/70 transition-transform duration-500 group-hover:rotate-12" />
          <p className="eyebrow">A sealed whisper</p>
          <p className="mt-2 font-display text-2xl text-foreground sm:text-3xl">{note.title}</p>

          <span className="animate-glow relative mt-6 flex size-16 items-center justify-center rounded-full bg-gold text-primary-foreground shadow-lg transition-transform duration-300 group-hover:scale-110">
            <Heart className="size-7 fill-current" />
          </span>

          <span className="mt-4 text-xs uppercase tracking-[0.28em] text-primary/90">
            Tap the seal to open
          </span>
        </button>
      ) : (
        <div className="animate-rise relative overflow-visible rounded-3xl border border-primary/45 bg-card/85 p-7 text-center shadow-luxe backdrop-blur-md sm:p-10">
          {/* One-shot golden heart burst on open */}
          <div key={burstKey} aria-hidden className="pointer-events-none absolute left-1/2 top-8 -translate-x-1/2">
            {BURST_HEARTS.map((item, idx) => (
              <Heart
                key={idx}
                className={`animate-seal-burst absolute fill-primary text-primary ${item.size}`}
                style={{
                  ["--tx" as string]: item.tx,
                  ["--ty" as string]: item.ty,
                  animationDelay: item.delay,
                }}
              />
            ))}
          </div>

          <Heart className="mx-auto size-6 fill-primary text-primary" />
          <p className="eyebrow mt-3">Just for you</p>
          <h3 className="mt-2 font-display text-3xl text-foreground sm:text-4xl">{note.title}</h3>
          <p className="mt-5 whitespace-pre-line font-display text-xl leading-relaxed text-foreground/90 sm:text-2xl">
            {note.message}
          </p>
          {note.signature && (
            <p className="mt-6 font-script text-4xl text-gold">{note.signature}</p>
          )}
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="mt-6 text-xs uppercase tracking-[0.26em] text-muted-foreground transition-colors hover:text-primary"
          >
            Fold it back
          </button>
        </div>
      )}
    </div>
  );
}
