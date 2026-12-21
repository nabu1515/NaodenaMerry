import { useEffect, useState } from "react";

import { ANNIVERSARY_ISO } from "@/lib/anniversary";

const TARGET = new Date(`${ANNIVERSARY_ISO}T00:00:00`).getTime();

export function Countdown() {
  // Filled in after the page loads, so the clock always matches her phone.
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const left = now === null ? null : TARGET - now;
  if (left !== null && left <= 0) {
    return (
      <p className="font-display text-3xl italic text-gold sm:text-4xl">Today is our day. Happy anniversary.</p>
    );
  }

  const total = left === null ? null : Math.floor(left / 1000);
  const parts = [
    { label: "Days", value: total === null ? null : Math.floor(total / 86400) },
    { label: "Hours", value: total === null ? null : Math.floor((total % 86400) / 3600) },
    { label: "Minutes", value: total === null ? null : Math.floor((total % 3600) / 60) },
    { label: "Seconds", value: total === null ? null : total % 60 },
  ];

  return (
    <div className="grid grid-cols-4 gap-2 sm:gap-4" role="timer" aria-label="Time until our anniversary">
      {parts.map((part) => (
        <div
          key={part.label}
          className="rounded-2xl border border-border bg-card/60 px-2 py-5 text-center shadow-luxe backdrop-blur-sm sm:py-7"
        >
          <div className="font-display text-4xl font-medium tabular-nums text-gold sm:text-6xl">
            {part.value === null ? "–" : String(part.value).padStart(2, "0")}
          </div>
          <div className="mt-2 text-[0.6rem] uppercase tracking-[0.3em] text-muted-foreground sm:text-xs">
            {part.label}
          </div>
        </div>
      ))}
    </div>
  );
}
