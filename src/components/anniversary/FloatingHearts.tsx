import { Heart } from "lucide-react";

// Fixed positions so the server and the browser draw the same thing.
const HEARTS = Array.from({ length: 12 }, (_, i) => ({
  left: (i * 37 + 9) % 100,
  size: 10 + ((i * 7) % 14),
  delay: (i * 1.3) % 14,
  duration: 12 + ((i * 5) % 9),
}));

export function FloatingHearts() {
  return (
    <div aria-hidden className="motion-hearts pointer-events-none absolute inset-0 overflow-hidden">
      {HEARTS.map((heart, i) => (
        <Heart
          key={i}
          className="absolute -bottom-8 animate-float-up fill-rose/60 text-rose/60"
          style={{
            left: `${heart.left}%`,
            width: heart.size,
            height: heart.size,
            animationDelay: `${heart.delay}s`,
            animationDuration: `${heart.duration}s`,
          }}
        />
      ))}
    </div>
  );
}
