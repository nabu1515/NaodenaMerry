import { ArrowLeft, Heart, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";

import { HER_NAME, type SecretNote } from "@/lib/anniversary";
import { MuseumCouple, SoloManWaiting, SoloWomanWalking } from "./MuseumCouple";

const NO_STAGES = [
  { text: "Do you love me? ♥", mood: "happy", yesScale: 1, noScale: 1 },
  { text: "Wait... are you sure? 🥺", mood: "worried", yesScale: 1.1, noScale: 0.92 },
  { text: "nah that's not right...", mood: "silly", yesScale: 1.2, noScale: 0.84 },
  { text: "try again 😭", mood: "cry", yesScale: 1.28, noScale: 0.76 },
  { text: "be serious...", mood: "serious", yesScale: 1.36, noScale: 0.68 },
  { text: "okay now you're just playing...", mood: "smug", yesScale: 1.44, noScale: 0.6 },
  { text: "okay last chance...", mood: "beg", yesScale: 1.52, noScale: 0.52 },
] as const;

function CuteCat({ mood }: { mood: string }) {
  return (
    <svg width="78" height="68" viewBox="0 0 78 68" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden>
      {/* Ears */}
      <polygon points="16,28 19,6 32,20" fill="#ffffff" stroke="#351924" strokeWidth="3" strokeLinejoin="round" />
      <polygon points="62,28 59,6 46,20" fill="#ffffff" stroke="#351924" strokeWidth="3" strokeLinejoin="round" />
      {/* Fluffy head + body */}
      <path
        d="M15 36 C15 20, 63 20, 63 36 C63 49, 57 54, 57 64 L21 64 C21 54, 15 49, 15 36 Z"
        fill="#ffffff"
        stroke="#351924"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      {/* Eyes */}
      {mood === "cry" || mood === "beg" ? (
        <>
          <circle cx="30" cy="36" r="4.5" fill="#2c141d" />
          <circle cx="48" cy="36" r="4.5" fill="#2c141d" />
          <circle cx="29" cy="34.5" r="1.5" fill="#ffffff" />
          <circle cx="47" cy="34.5" r="1.5" fill="#ffffff" />
          <path d="M27 42 Q26 49 28 51" stroke="#64b5f6" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M51 42 Q52 49 50 51" stroke="#64b5f6" strokeWidth="2.5" strokeLinecap="round" />
        </>
      ) : mood === "love" ? (
        <>
          <path d="M26 37 C26 33, 30 33, 30 36 C30 33, 34 33, 34 37 C34 40, 30 42, 30 42 C30 42, 26 40, 26 37 Z" fill="#e04368" />
          <path d="M44 37 C44 33, 48 33, 48 36 C48 33, 52 33, 52 37 C52 40, 48 42, 48 42 C48 42, 44 40, 44 37 Z" fill="#e04368" />
        </>
      ) : (
        <>
          <circle cx="30" cy="36" r="3.4" fill="#2c141d" />
          <circle cx="48" cy="36" r="3.4" fill="#2c141d" />
        </>
      )}
      {/* Blush */}
      <ellipse cx="23" cy="42" rx="4" ry="2.2" fill="#f7a8b8" opacity="0.7" />
      <ellipse cx="55" cy="42" rx="4" ry="2.2" fill="#f7a8b8" opacity="0.7" />
      {/* Mouth */}
      {mood === "worried" || mood === "cry" || mood === "serious" || mood === "beg" ? (
        <path d="M34 46 Q39 42 44 46" stroke="#351924" strokeWidth="2.5" strokeLinecap="round" fill="none" />
      ) : (
        <path d="M33 44 Q36 48 39 44 Q42 48 45 44" stroke="#351924" strokeWidth="2.5" strokeLinecap="round" fill="none" />
      )}
    </svg>
  );
}

const CANDLE_POSITIONS = [
  { side: "left", bottom: "6%", offset: "5%", size: "h-12 w-3" },
  { side: "left", bottom: "18%", offset: "11%", size: "h-10 w-2.5" },
  { side: "left", bottom: "30%", offset: "17%", size: "h-8 w-2.5" },
  { side: "right", bottom: "6%", offset: "5%", size: "h-12 w-3" },
  { side: "right", bottom: "18%", offset: "11%", size: "h-10 w-2.5" },
  { side: "right", bottom: "30%", offset: "17%", size: "h-8 w-2.5" },
] as const;

const PETALS = [
  { left: "40%", top: "68%", rot: "18deg" },
  { left: "49%", top: "74%", rot: "-24deg" },
  { left: "58%", top: "69%", rot: "40deg" },
  { left: "44%", top: "82%", rot: "-12deg" },
  { left: "55%", top: "86%", rot: "30deg" },
  { left: "34%", top: "78%", rot: "52deg" },
  { left: "64%", top: "80%", rot: "-38deg" },
  { left: "46%", top: "64%", rot: "10deg" },
] as const;

export function LoveQuestionRoom({
  secretNote,
  onExit,
  onBackToGallery,
}: {
  secretNote: SecretNote;
  onExit: () => void;
  onBackToGallery: () => void;
}) {
  const [curtainsOpen, setCurtainsOpen] = useState(false);
  const [sheArrived, setSheArrived] = useState(false);
  const [screenLit, setScreenLit] = useState(false);
  const [noCount, setNoCount] = useState(0);
  const [answeredYes, setAnsweredYes] = useState(false);
  const [showLetter, setShowLetter] = useState(false);

  useEffect(() => {
    const t1 = window.setTimeout(() => setCurtainsOpen(true), 220);
    const t2 = window.setTimeout(() => setSheArrived(true), 2250);
    const t3 = window.setTimeout(() => setScreenLit(true), 2650);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, []);

  const stage = NO_STAGES[Math.min(noCount, NO_STAGES.length - 1)];

  const handleNo = () => {
    setNoCount((prev) => Math.min(prev + 1, NO_STAGES.length - 1));
  };

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-linear-to-b from-[#2b0916] via-[#59142c] to-[#3c0f20]">
      {/* === 3D CANDLELIT BURGUNDY ROOM BACKGROUND === */}
      <div className={`relative flex h-full w-full flex-col items-center justify-center transition-all duration-700 ${showLetter ? "scale-[1.03] blur-md brightness-75" : ""}`}>
        {/* Cinema marquee banner */}
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-col items-center bg-linear-to-b from-[#110308] to-transparent pt-12 sm:pt-5">
          <p className="rounded-full border border-[#d9ba76]/50 bg-ink/80 px-4 py-1 text-[0.6rem] uppercase tracking-[0.34em] text-[#ecd59c] shadow-[0_0_24px_rgba(217,186,118,0.3)]">
            {sheArrived ? "2027 Anniversary · For You" : "He is waiting for you…"}
          </p>
        </div>

        {/* Tiered velvet cinema seat silhouettes */}
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-[11%] flex justify-between px-2 opacity-85 sm:px-8">
          <div className="flex gap-1.5 sm:gap-2.5">
            <span className="block h-10 w-6 rounded-t-xl border-t border-[#c9a45c]/30 bg-[#56142c] shadow-md sm:h-14 sm:w-9" />
            <span className="block h-10 w-6 rounded-t-xl border-t border-[#c9a45c]/30 bg-[#56142c] shadow-md sm:h-14 sm:w-9" />
            <span className="block h-10 w-6 rounded-t-xl border-t border-[#c9a45c]/30 bg-[#56142c] shadow-md sm:h-14 sm:w-9" />
          </div>
          <div className="flex gap-1.5 sm:gap-2.5">
            <span className="block h-10 w-6 rounded-t-xl border-t border-[#c9a45c]/30 bg-[#56142c] shadow-md sm:h-14 sm:w-9" />
            <span className="block h-10 w-6 rounded-t-xl border-t border-[#c9a45c]/30 bg-[#56142c] shadow-md sm:h-14 sm:w-9" />
            <span className="block h-10 w-6 rounded-t-xl border-t border-[#c9a45c]/30 bg-[#56142c] shadow-md sm:h-14 sm:w-9" />
          </div>
        </div>

        {/* Gold baseboard along far wall */}
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-[36%] h-1.5 bg-linear-to-r from-[#8b6b33] via-[#e4c986] to-[#8b6b33]" />

        {/* Floor perspective surface */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[36%] bg-linear-to-b from-[#6e3a4c] via-[#4a1e2e] to-[#280c17]"
        >
          {/* Glowing pink rose-petal carpet runner */}
          <div
            className="mx-auto h-full w-[52%] min-w-52 bg-linear-to-b from-[#f06e90] via-[#e2577c] to-[#c94166] shadow-[0_0_40px_rgba(236,111,140,0.45)]"
            style={{ clipPath: "polygon(22% 0%, 78% 0%, 100% 100%, 0% 100%)" }}
          />
          {/* Scattered petals */}
          {PETALS.map((petal, idx) => (
            <span
              key={idx}
              className="absolute h-2 w-3.5 rounded-full bg-pink-200/80"
              style={{ left: petal.left, top: `calc(${petal.top} - 60%)`, transform: `rotate(${petal.rot})` }}
            />
          ))}
        </div>

        {/* Flickering pillar candles flanking the pink runner */}
        {CANDLE_POSITIONS.map((c, idx) => (
          <div
            key={idx}
            aria-hidden
            className="pointer-events-none absolute flex flex-col items-center"
            style={{
              bottom: c.bottom,
              ...(c.side === "left" ? { left: c.offset } : { right: c.offset }),
            }}
          >
            <span
              className="animate-candle-flicker mb-0.5 block size-3 rounded-full bg-amber-200 shadow-[0_0_16px_6px_rgba(255,200,90,0.75)]"
              style={{ animationDelay: `${idx * 0.25}s` }}
            />
            <span className={`block rounded-t-sm bg-linear-to-b from-amber-50 to-amber-200/90 shadow-md ${c.size}`} />
          </div>
        ))}

        {/* === MAIN GOLD-FRAMED INTERACTIVE SCREEN ("Do you love me?") === */}
        <div className="relative z-10 -mt-32 flex w-[92%] max-w-2xl flex-col items-center sm:-mt-20">
          <div
            className={`w-full rounded-xl border-4 border-[#c9a45c] bg-[#fff2f6] p-6 text-center shadow-[0_24px_80px_-10px_rgba(0,0,0,0.9),0_0_55px_rgba(255,210,225,0.28)] transition-all duration-700 sm:p-10 ${
              screenLit ? "opacity-100 scale-100" : "opacity-40 scale-[0.98]"
            }`}
          >
            <div className="flex justify-center">
              <CuteCat mood={answeredYes ? "love" : stage.mood} />
            </div>

            {!answeredYes ? (
              <>
                <h2 className="mt-3 font-display text-2xl font-semibold text-[#5a1630] sm:text-4xl">
                  {stage.text}
                </h2>
                <div className="mt-6 flex min-h-20 flex-wrap items-center justify-center gap-4">
                  <button
                    type="button"
                    onClick={() => setAnsweredYes(true)}
                    style={{ transform: `scale(${stage.yesScale})` }}
                    className="cursor-pointer rounded-xl bg-[#4eb87d] px-7 py-2.5 text-base font-bold uppercase tracking-wider text-white shadow-md transition-all duration-300 hover:bg-[#43a36e] active:scale-95"
                  >
                    YES
                  </button>
                  <button
                    type="button"
                    onClick={handleNo}
                    style={{ transform: `scale(${stage.noScale})` }}
                    className="cursor-pointer rounded-xl bg-[#df5262] px-6 py-2.5 text-sm font-bold uppercase tracking-wider text-white shadow-md transition-all duration-300 hover:bg-[#c84353] active:scale-95"
                  >
                    NO
                  </button>
                </div>
              </>
            ) : (
              <div className="animate-rise">
                <h2 className="mt-3 font-display text-3xl font-semibold text-[#6b1a38] sm:text-4xl">
                  I love you more! <Heart className="inline size-7 fill-[#e04368] text-[#e04368]" />
                </h2>
                <p className="mt-2 font-display text-lg italic text-[#7a334e]">
                  Every little moment, every lifetime.
                </p>
                <button
                  type="button"
                  onClick={() => setShowLetter(true)}
                  className="mt-6 cursor-pointer rounded-xl bg-[#8d2d52] px-8 py-3 text-xs font-bold uppercase tracking-[0.26em] text-white shadow-lg transition-all hover:bg-[#772243] active:scale-95"
                >
                  Continue
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Small right-side desk + "A letter for you" plaque (clickable after YES!) */}
        <button
          type="button"
          onClick={() => {
            if (answeredYes) setShowLetter(true);
          }}
          className={`absolute bottom-[20%] right-4 hidden flex-col items-center sm:flex ${
            answeredYes ? "cursor-pointer opacity-100" : "opacity-80"
          }`}
        >
          <span className="rounded-md border border-[#c9a45c]/70 bg-ink/85 px-3 py-2 text-center shadow-lg">
            <span className="block text-[0.52rem] uppercase tracking-[0.26em] text-primary">Open your heart</span>
            <span className="block font-display text-sm text-foreground">A letter for you</span>
          </span>
          <span className="mt-1.5 flex h-4 w-20 items-center justify-center rounded-sm border-b-4 border-[#9b7638] bg-[#c9a45c]/90">
            <span className="h-2.5 w-6 rounded-[2px] bg-white shadow">
              <span className="mx-auto mt-0.5 block size-1.5 rounded-full bg-[#d63d5c]" />
            </span>
          </span>
        </button>

        {!sheArrived ? (
          <>
            <div className="pointer-events-none absolute bottom-[11%] left-1/2 z-10 -translate-x-[72%] sm:bottom-[15%]">
              <SoloManWaiting className="scale-[0.68] sm:scale-[0.86]" />
            </div>
            <div
              className="pointer-events-none absolute left-1/2 z-20 transition-all duration-[2000ms] ease-out"
              style={{
                bottom: curtainsOpen ? "10%" : "-2%",
                transform: `translateX(${curtainsOpen ? "-4%" : "-50%"}) scale(${curtainsOpen ? 0.68 : 0.96})`,
              }}
            >
              <SoloWomanWalking walking={true} />
            </div>
          </>
        ) : (
          <div className="animate-rise pointer-events-none absolute bottom-[9%] left-1/2 z-10 -translate-x-1/2 sm:bottom-[14%]">
            <MuseumCouple pose="walk-away" hasBouquet={true} className="scale-[0.7] sm:scale-[0.88]" />
          </div>
        )}

        {/* Parting red velvet cinema curtains */}
        <div
          aria-hidden
          className="pointer-events-none fixed inset-y-0 left-0 z-30 w-1/2 bg-linear-to-r from-[#2c0512] via-[#6d132e] to-[#4a0b1f] shadow-2xl transition-transform duration-[1100ms] ease-in-out"
          style={{ transform: curtainsOpen ? "translateX(-92%)" : "translateX(0%)" }}
        />
        <div
          aria-hidden
          className="pointer-events-none fixed inset-y-0 right-0 z-30 w-1/2 bg-linear-to-l from-[#2c0512] via-[#6d132e] to-[#4a0b1f] shadow-2xl transition-transform duration-[1100ms] ease-in-out"
          style={{ transform: curtainsOpen ? "translateX(92%)" : "translateX(0%)" }}
        />
      </div>

      {/* === TOP NAVIGATION BAR === */}
      {!showLetter && (
        <div className="absolute inset-x-0 top-0 z-20 flex items-center justify-between px-4 pt-[max(0.9rem,env(safe-area-inset-top))] sm:px-6">
          <button
            type="button"
            onClick={onBackToGallery}
            className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-primary/40 bg-ink/75 px-4 text-xs font-medium uppercase tracking-[0.22em] text-foreground backdrop-blur-sm transition-colors hover:border-primary hover:text-primary"
          >
            <ArrowLeft className="size-4" /> Gallery
          </button>
          <button
            type="button"
            onClick={onExit}
            className="rounded-full border border-border bg-ink/70 px-3.5 py-2 text-[0.65rem] uppercase tracking-[0.22em] text-muted-foreground backdrop-blur-sm transition-colors hover:border-primary hover:text-primary"
          >
            Exit
          </button>
        </div>
      )}

      {/* === FROSTED-GLASS LOVE LETTER FINALE (appears right after hitting CONTINUE!) === */}
      {showLetter && (
        <div className="animate-rise fixed inset-0 z-40 flex h-dvh w-screen items-center justify-center overflow-y-auto p-4 sm:p-8">
          <article className="relative my-auto w-full max-w-xl rounded-2xl border border-white/30 bg-[#f6edf0]/75 p-7 text-[#2d121d] shadow-[0_32px_90px_rgba(0,0,0,0.65)] backdrop-blur-xl sm:p-12">
            {/* Subtle monogram header like a real museum letter */}
            <div className="flex items-center gap-3 border-b border-[#2d121d]/15 pb-4">
              <span className="flex size-10 items-center justify-center rounded-full border border-[#2d121d]/40 font-display text-sm italic">
                M&amp;N
              </span>
              <span className="text-[0.62rem] uppercase tracking-[0.3em] text-[#5e2d40]">
                A private note for {HER_NAME}
              </span>
            </div>

            <p className="mt-6 text-[0.65rem] uppercase tracking-[0.32em] text-[#6d354a]">
              From my heart
            </p>
            <h2 className="mt-1 font-queen text-4xl font-medium italic text-[#2c111b] sm:text-5xl">
              To my favorite person.
            </h2>

            <p className="mt-6 font-display text-2xl italic text-[#3a1824]">My love,</p>

            <div className="mt-4 space-y-4 font-display text-xl leading-relaxed text-[#351722] sm:text-[1.4rem]">
              <p className="whitespace-pre-line">{secretNote.message}</p>
              <p>
                This museum is not just a collection of pictures. It is a reminder of everything I treasure about us,
                and everything I still hope we get to experience together.
              </p>
              <p>In every lifetime, I would find my way back to you.</p>
            </div>

            {secretNote.signature && (
              <p className="mt-8 text-right font-queen text-2xl italic text-[#6d2240]">
                {secretNote.signature}
              </p>
            )}

            <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[#2d121d]/15 pt-5">
              <button
                type="button"
                onClick={() => setShowLetter(false)}
                className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full border border-[#2d121d]/25 px-4 text-xs uppercase tracking-[0.2em] text-[#451d2c] transition-colors hover:bg-[#2d121d]/10"
              >
                <ArrowLeft className="size-3.5" /> Back to 2027 Anniversary
              </button>
              <button
                type="button"
                onClick={onExit}
                className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-full bg-[#6e1c3b] px-6 text-xs font-medium uppercase tracking-[0.24em] text-white shadow-lg transition-colors hover:bg-[#57142e]"
              >
                <Sparkles className="size-3.5" /> Continue to plan our night
              </button>
            </div>
          </article>
        </div>
      )}
    </div>
  );
}
