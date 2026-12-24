import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, Expand, Heart, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { DEFAULT_SECRET_NOTE, MAX_GALLERY_PHOTOS, type Photo, type SecretNote } from "@/lib/anniversary";
import { LoveQuestionRoom } from "./LoveQuestionRoom";
import { MuseumCouple } from "./MuseumCouple";

function shufflePhotos(items: Photo[]): Photo[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

type Stage = "intro" | "corridor" | "finale";
type WallSide = "left" | "right";

type MemoryStation = {
  index: number;
  side: WallSide;
  frameX: number;
  frameY: number;
  frameZ: number;
  wallNormalX: number;
  coupleX: number;
  coupleZ: number;
  coupleYaw: number;
};

type CameraPose = {
  perspective: number;
  originY: number;
  pitch: number;
  yaw: number;
  tx: number;
  ty: number;
  tz: number;
};

type CoupleState = {
  x: number;
  z: number;
  walking: boolean;
  lookAt: "center" | "left" | "right";
};

const BAY_DEPTH = 540;
const HALF_WIDTH = 340;
const FRAME_WALL_INSET = 28;
// Comfortable viewing distance in front of the active wall (NOT on the far opposite wall)
const COUPLE_VIEW_OFFSET_X = 148;

const FALLBACK_STATION: MemoryStation = {
  index: 0,
  side: "left",
  frameX: -HALF_WIDTH + FRAME_WALL_INSET,
  frameY: -35,
  frameZ: -80,
  wallNormalX: 1,
  coupleX: -COUPLE_VIEW_OFFSET_X,
  coupleZ: 36,
  coupleYaw: 0,
};

const FALLBACK_CAMERA: CameraPose = {
  perspective: 980,
  originY: 44,
  pitch: -2,
  yaw: 10,
  tx: 110,
  ty: 24,
  tz: -440,
};

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

function clampIndex(idx: number, length: number): number {
  if (length <= 0) return 0;
  return clamp(Math.floor(idx), 0, length - 1);
}

function buildStation(index: number): MemoryStation {
  const safeIndex = Math.max(0, Math.floor(index));
  const side: WallSide = safeIndex % 2 === 0 ? "left" : "right";
  const wallNormalX = side === "left" ? 1 : -1;
  const frameX = side === "left" ? -HALF_WIDTH + FRAME_WALL_INSET : HALF_WIDTH - FRAME_WALL_INSET;
  const frameZ = -safeIndex * BAY_DEPTH - 80;
  return {
    index: safeIndex,
    side,
    frameX,
    frameY: -35,
    frameZ,
    wallNormalX,
    coupleX: side === "left" ? -COUPLE_VIEW_OFFSET_X : COUPLE_VIEW_OFFSET_X,
    coupleZ: frameZ + 116,
    coupleYaw: 0,
  };
}

function computeCameraPose(
  station: MemoryStation | undefined,
  coupleState: CoupleState,
  viewportW: number,
  viewportH: number,
): CameraPose {
  const s = station ?? FALLBACK_STATION;
  const safeW = Math.max(320, Number.isFinite(viewportW) ? viewportW : 390);
  const safeH = Math.max(480, Number.isFinite(viewportH) ? viewportH : 844);
  const isPortrait = safeW < 640 || safeH > safeW * 1.15;

  const perspective = isPortrait
    ? clamp(safeW * 2.15, 760, 960)
    : clamp(safeW * 0.92, 980, 1220);

  // Phase 1 (Walk): Camera follows directly behind the couple down the center corridor.
  if (coupleState.walking || coupleState.lookAt === "center") {
    const camZ = coupleState.z + (isPortrait ? 460 : 390);
    return {
      perspective,
      originY: isPortrait ? 43 : 45,
      pitch: -1,
      yaw: 0,
      tx: 0,
      ty: isPortrait ? 44 : 20,
      tz: -camZ,
    };
  }

  // Phase 2 (Stop & View): Swing viewer's camera WITH the couple to face the wall painting!
  // Right-hand rule around CSS +Y (down):
  // - Looking toward LEFT wall (-X) requires NEGATIVE rotateY (e.g. -60deg).
  // - Looking toward RIGHT wall (+X) requires POSITIVE rotateY (e.g. +60deg).
  const isLeft = s.side === "left";
  const yaw = isLeft ? (isPortrait ? -44 : -50) : isPortrait ? 44 : 50;
  const pitch = isPortrait ? -2 : -1;

  // Keep camera comfortably inside the hall behind the couple facing the framed painting.
  const camWorldX = isLeft ? (isPortrait ? 90 : 80) : isPortrait ? -90 : -80;
  const camWorldZ = s.frameZ + (isPortrait ? 330 : 270);

  return {
    perspective,
    originY: isPortrait ? 42 : 44,
    pitch,
    yaw,
    tx: -camWorldX,
    ty: isPortrait ? 46 : 22,
    tz: -camWorldZ,
  };
}

export function Gallery({
  photos,
  secretNote = DEFAULT_SECRET_NOTE,
}: {
  photos: Photo[];
  secretNote?: SecretNote;
}) {
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [stage, setStage] = useState<Stage>("intro");
  const [displayPhotos, setDisplayPhotos] = useState<Photo[]>(photos);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [viewport, setViewport] = useState({ width: 1024, height: 768 });

  const items = useMemo(
    () =>
      displayPhotos.length > 0
        ? displayPhotos.map((p) => ({ key: p.id, url: p.url, caption: (p.caption ?? "").trim() }))
        : Array.from({ length: Math.min(6, MAX_GALLERY_PHOTOS) }, (_, i) => ({
            key: `empty-${i}`,
            url: null as string | null,
            caption: `Memory ${i + 1}`,
          })),
    [displayPhotos],
  );

  const stations = useMemo(() => items.map((_, i) => buildStation(i)), [items]);

  const initialStation = stations[0] ?? FALLBACK_STATION;
  const [couple, setCouple] = useState<CoupleState>({
    x: initialStation.coupleX,
    z: initialStation.coupleZ,
    walking: false,
    lookAt: initialStation.side,
  });

  const lastValidCameraRef = useRef<CameraPose>(FALLBACK_CAMERA);
  const lastValidCoupleRef = useRef<CoupleState>({
    x: initialStation.coupleX,
    z: initialStation.coupleZ,
    walking: false,
    lookAt: initialStation.side,
  });
  const walkTimerRef = useRef<number | null>(null);
  const frameRefs = useRef<Array<HTMLDivElement | null>>([]);
  const navTokenRef = useRef(0);

  const cancelInFlight = useCallback(() => {
    navTokenRef.current += 1;
    if (walkTimerRef.current !== null) {
      window.clearTimeout(walkTimerRef.current);
      walkTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    setMounted(true);
    const updateViewport = () => {
      setViewport({
        width: window.innerWidth || 390,
        height: window.innerHeight || 844,
      });
    };
    updateViewport();
    window.addEventListener("resize", updateViewport);
    return () => {
      window.removeEventListener("resize", updateViewport);
      cancelInFlight();
    };
  }, [cancelInFlight]);

  useEffect(() => {
    cancelInFlight();
    setDisplayPhotos(photos.length > 1 ? shufflePhotos(photos) : photos);
    setCurrentIdx(0);
    setLightboxIdx(null);
  }, [photos, cancelInFlight]);

  const moveCoupleToStation = useCallback(
    (targetIdx: number) => {
      const safeIdx = clampIndex(targetIdx, stations.length);
      const target = stations[safeIdx] ?? FALLBACK_STATION;
      const myToken = navTokenRef.current;

      try {
        // Phase 1 (Walk): Move smoothly along the corridor center path (x = 0) to the next memory's Z
        const walkPose: CoupleState = {
          x: 0,
          z: target.coupleZ,
          walking: true,
          lookAt: "center",
        };
        setCouple(walkPose);
        lastValidCoupleRef.current = walkPose;

        // Phase 2 (Pause & View): Step slightly toward the active wall and look toward that photo frame
        walkTimerRef.current = window.setTimeout(() => {
          if (navTokenRef.current !== myToken) return;
          const arrivedPose: CoupleState = {
            x: target.coupleX,
            z: target.coupleZ,
            walking: false,
            lookAt: target.side,
          };
          setCouple(arrivedPose);
          lastValidCoupleRef.current = arrivedPose;
          walkTimerRef.current = null;
        }, 580);
      } catch (err) {
        console.error("Couple movement fallback triggered", err);
        setCouple(lastValidCoupleRef.current);
      }
    },
    [stations],
  );

  const navigateToMemory = useCallback(
    (requestedIdx: number) => {
      try {
        cancelInFlight();
        const safeIdx = clampIndex(requestedIdx, items.length);
        setCurrentIdx(safeIdx);
        moveCoupleToStation(safeIdx);
      } catch (err) {
        console.error("Memory navigation fallback triggered", err);
        setCouple(lastValidCoupleRef.current);
      }
    },
    [cancelInFlight, items.length, moveCoupleToStation],
  );

  const openLightboxSafe = useCallback(
    (requestedIdx: number) => {
      cancelInFlight();
      if (displayPhotos.length === 0) return;
      const safeIdx = clampIndex(requestedIdx, displayPhotos.length);
      if (!displayPhotos[safeIdx]) return;
      setLightboxIdx(safeIdx);
    },
    [cancelInFlight, displayPhotos],
  );

  // Safe camera pose computation with fallback to last valid state
  const safeCurrentIdx = clampIndex(currentIdx, items.length);
  const activeStation = stations[safeCurrentIdx] ?? FALLBACK_STATION;
  const activeItem = items[safeCurrentIdx];

  const cameraPose: CameraPose = useMemo(() => {
    try {
      const next = computeCameraPose(activeStation, couple, viewport.width, viewport.height);
      lastValidCameraRef.current = next;
      return next;
    } catch (err) {
      console.error("Camera pose fallback triggered", err);
      return lastValidCameraRef.current;
    }
  }, [activeStation, couple, viewport.width, viewport.height]);

  // Keep couple synced when entering the corridor
  useEffect(() => {
    if (stage === "corridor") {
      moveCoupleToStation(safeCurrentIdx);
    }
    return () => cancelInFlight();
  }, [stage, safeCurrentIdx, moveCoupleToStation, cancelInFlight]);

  // Lock page scrolling while 3D museum or lightbox is open
  useEffect(() => {
    if (!open && lightboxIdx === null) return;
    const prevOverflow = document.body.style.overflow;
    const prevOverscroll = document.body.style.overscrollBehavior;
    document.body.style.overflow = "hidden";
    document.body.style.overscrollBehavior = "none";

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (lightboxIdx !== null) setLightboxIdx(null);
        else {
          cancelInFlight();
          setOpen(false);
        }
      }
      if (stage === "corridor" && lightboxIdx === null) {
        if (e.key === "ArrowRight" && safeCurrentIdx < items.length - 1) navigateToMemory(safeCurrentIdx + 1);
        if (e.key === "ArrowLeft" && safeCurrentIdx > 0) navigateToMemory(safeCurrentIdx - 1);
      }
      if (lightboxIdx !== null && displayPhotos.length > 0) {
        if (e.key === "ArrowRight") setLightboxIdx((prev) => (prev === null ? 0 : (prev + 1) % displayPhotos.length));
        if (e.key === "ArrowLeft")
          setLightboxIdx((prev) => (prev === null ? 0 : (prev - 1 + displayPhotos.length) % displayPhotos.length));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.body.style.overscrollBehavior = prevOverscroll;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, lightboxIdx, stage, safeCurrentIdx, items.length, displayPhotos.length, navigateToMemory, cancelInFlight]);

  const enterMuseum = () => {
    cancelInFlight();
    setStage("intro");
    setCurrentIdx(0);
    setLightboxIdx(null);
    setOpen(true);
  };

  const exitMuseum = () => {
    cancelInFlight();
    setLightboxIdx(null);
    setOpen(false);
  };

  const totalDepth = items.length * BAY_DEPTH + 440;
  const activeLightboxPhoto = lightboxIdx !== null ? displayPhotos[lightboxIdx] : null;
  const activeLightboxCaption = (activeLightboxPhoto?.caption ?? "").trim();

  /* === 1. FULL-SCREEN SINGLE-PHOTO VIEWER (Portal, zero scroll) === */
  const lightboxPortal =
    mounted && activeLightboxPhoto && lightboxIdx !== null
      ? createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Memory viewer"
            className="fixed inset-0 z-[10000] flex h-dvh w-screen items-center justify-center overflow-hidden overscroll-none bg-ink/96 p-4 sm:p-6"
            onClick={() => setLightboxIdx(null)}
          >
            <div className="absolute inset-x-0 top-0 z-20 flex items-center justify-between px-4 pb-2 pt-[max(1rem,env(safe-area-inset-top))] sm:px-6 sm:pt-5">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxIdx(null);
                }}
                className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-full border border-primary/50 bg-card/90 px-4 text-xs font-medium uppercase tracking-[0.22em] text-foreground shadow-lg backdrop-blur-md transition-colors hover:border-primary hover:text-primary"
              >
                <ArrowLeft className="size-4" /> Back
              </button>
              <p className="eyebrow rounded-full bg-card/80 px-3 py-1.5 backdrop-blur-sm">
                {lightboxIdx + 1} / {displayPhotos.length}
              </p>
            </div>

            {displayPhotos.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setLightboxIdx((prev) => (prev === null ? 0 : (prev - 1 + displayPhotos.length) % displayPhotos.length));
                  }}
                  aria-label="Previous photo"
                  className="absolute left-2.5 top-1/2 z-20 flex size-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-border bg-card/85 text-foreground backdrop-blur-sm hover:border-primary hover:text-primary sm:left-5 sm:size-11"
                >
                  <ChevronLeft className="size-5" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setLightboxIdx((prev) => (prev === null ? 0 : (prev + 1) % displayPhotos.length));
                  }}
                  aria-label="Next photo"
                  className="absolute right-2.5 top-1/2 z-20 flex size-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-border bg-card/85 text-foreground backdrop-blur-sm hover:border-primary hover:text-primary sm:right-5 sm:size-11"
                >
                  <ChevronRight className="size-5" />
                </button>
              </>
            )}

            <div className="relative flex max-h-[78dvh] max-w-[92vw] items-center justify-center overflow-hidden rounded-2xl border border-primary/30 shadow-luxe">
              <img
                src={activeLightboxPhoto.url}
                alt={activeLightboxCaption || `Our memory ${lightboxIdx + 1}`}
                className="block max-h-[78dvh] max-w-[92vw] cursor-zoom-out object-contain"
              />
              {activeLightboxCaption && (
                <div className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center px-4">
                  <p className="max-w-[90%] rounded-2xl bg-ink/50 px-4 py-2 text-center font-display text-base italic leading-snug text-foreground backdrop-blur-md sm:text-xl">
                    {activeLightboxCaption}
                  </p>
                </div>
              )}
            </div>
          </div>,
          document.body,
        )
      : null;

  /* === 2. FULL-SCREEN 3D MUSEUM EXPERIENCE === */
  const museumPortal =
    mounted && open
      ? createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="3D Memory Museum"
            className="fixed inset-0 z-[9990] h-dvh w-screen overflow-hidden overscroll-none bg-[#16080d]"
          >
            {/* === STAGE A: OPENING HALL — KNEELING ROSE MOMENT === */}
            {stage === "intro" && (
              <div className="relative flex h-full w-full flex-col overflow-hidden bg-linear-to-b from-[#1a0a10] via-[#efe7dd] to-[#e6dcd0]">
                <div className="relative flex h-16 shrink-0 items-center justify-between bg-[#1c0a12] px-4 sm:px-6">
                  <span className="eyebrow">Museum of Us</span>
                  <button
                    type="button"
                    onClick={exitMuseum}
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-primary/40 bg-card/80 px-3.5 text-[0.65rem] uppercase tracking-[0.22em] text-foreground hover:border-primary hover:text-primary"
                  >
                    <X className="size-3.5" /> Close
                  </button>
                </div>

                <div className="relative flex flex-1 flex-col items-center justify-end overflow-hidden bg-linear-to-b from-[#eae1d6] via-[#f2ebe2] to-[#dfd3c4]">
                  <div aria-hidden className="absolute inset-y-0 left-0 w-[18%] bg-linear-to-b from-[#4a1126] to-[#340a1a] shadow-2xl" />
                  <div aria-hidden className="absolute inset-y-0 left-[18%] w-5 bg-linear-to-r from-[#5e1832] to-[#3d0e1f] shadow-lg sm:w-7" />
                  <div aria-hidden className="absolute inset-x-0 bottom-[28%] h-2 bg-linear-to-r from-[#8f6e33] via-[#d9ba76] to-[#8f6e33]" />

                  <div className="pointer-events-none absolute top-[10%] flex w-full items-start justify-end gap-8 pr-6 sm:gap-14 sm:pr-20">
                    {items.slice(0, 2).map((frame) => (
                      <div
                        key={frame.key}
                        className="w-36 overflow-hidden rounded-sm border-4 border-[#c9a45c] bg-white p-1.5 shadow-[0_18px_40px_rgba(40,18,25,0.28)] sm:w-52"
                      >
                        <div className="aspect-[4/5] w-full overflow-hidden bg-[#2b1019]">
                          {frame.url ? (
                            <img src={frame.url} alt="" className="size-full object-cover" />
                          ) : (
                            <div className="flex size-full items-center justify-center">
                              <Heart className="size-6 text-primary/70" />
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div aria-hidden className="absolute inset-x-0 bottom-0 h-[28%] bg-linear-to-b from-[#f7f0e6] to-[#e9dece]" />

                  <div className="relative z-10 mb-[14%] flex flex-col items-center sm:mb-[8%]">
                    <MuseumCouple pose="kneel" className="scale-95 sm:scale-125" />
                  </div>

                  <div className="absolute inset-x-0 bottom-0 z-20 flex flex-col items-center gap-3 bg-linear-to-t from-ink/85 via-ink/50 to-transparent px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-8 text-center">
                    <p className="font-display text-xl italic text-foreground sm:text-2xl">
                      “For the one who turned every day into a memory.”
                    </p>
                    <button
                      type="button"
                      onClick={() => setStage("corridor")}
                      className="animate-glow inline-flex h-12 cursor-pointer items-center gap-2.5 rounded-full bg-gold px-8 text-xs font-medium uppercase tracking-[0.26em] text-primary-foreground shadow-lg transition-opacity hover:opacity-95"
                    >
                      Walk through our gallery
                      <ArrowRight className="animate-arrow-nudge size-4" />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* === STAGE B: REAL 3D PERSPECTIVE MUSEUM CORRIDOR === */}
            {stage === "corridor" && (
              <div className="relative flex h-full w-full flex-col overflow-hidden bg-[#1b0a11]">
                {/* Top floating controls */}
                <div className="absolute inset-x-0 top-0 z-30 flex items-center justify-between px-4 pt-[max(0.9rem,env(safe-area-inset-top))] sm:px-6">
                  <button
                    type="button"
                    onClick={() => {
                      cancelInFlight();
                      setStage("intro");
                    }}
                    className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-primary/40 bg-ink/80 px-4 text-xs uppercase tracking-[0.2em] text-foreground backdrop-blur-sm hover:border-primary hover:text-primary"
                  >
                    <ArrowLeft className="size-4" /> Intro
                  </button>
                  <span className="eyebrow rounded-full bg-ink/80 px-3.5 py-1.5 backdrop-blur-sm">
                    {safeCurrentIdx + 1} / {items.length}
                  </span>
                  <button
                    type="button"
                    onClick={exitMuseum}
                    className="inline-flex h-10 cursor-pointer items-center gap-1 rounded-full border border-border bg-ink/75 px-3.5 text-[0.65rem] uppercase tracking-[0.2em] text-muted-foreground backdrop-blur-sm hover:border-primary hover:text-primary"
                  >
                    <X className="size-3.5" /> Exit
                  </button>
                </div>

                {/* === 3D PERSPECTIVE VIEWPORT === */}
                <div
                  className="relative flex h-full w-full items-center justify-center overflow-hidden"
                  style={{
                    perspective: `${cameraPose.perspective}px`,
                    perspectiveOrigin: `50% ${cameraPose.originY}%`,
                  }}
                >
                  <div
                    className="relative h-0 w-0"
                    style={{
                      transformStyle: "preserve-3d",
                      transform: `rotateX(${cameraPose.pitch}deg) rotateY(${cameraPose.yaw}deg) translate3d(${cameraPose.tx}px, ${cameraPose.ty}px, ${cameraPose.tz}px)`,
                      transition: couple.walking
                        ? "transform 580ms cubic-bezier(0.22, 1, 0.36, 1)"
                        : "transform 680ms cubic-bezier(0.22, 1, 0.36, 1)",
                    }}
                  >
                    {/* CEILING */}
                    <div
                      aria-hidden
                      style={{
                        position: "absolute",
                        width: `${HALF_WIDTH * 2}px`,
                        height: `${totalDepth}px`,
                        left: `${-HALF_WIDTH}px`,
                        top: `${-totalDepth / 2}px`,
                        background: "linear-gradient(180deg, #1b0a10, #12060a)",
                        transform: `translate3d(0, -250px, ${-totalDepth / 2 + 250}px) rotateX(90deg)`,
                        borderLeft: "4px solid #c9a45c",
                        borderRight: "4px solid #c9a45c",
                        backfaceVisibility: "hidden",
                        WebkitBackfaceVisibility: "hidden",
                      }}
                    />

                    {/* FLOOR (Warm cream gallery marble) */}
                    <div
                      aria-hidden
                      style={{
                        position: "absolute",
                        width: `${HALF_WIDTH * 2}px`,
                        height: `${totalDepth}px`,
                        left: `${-HALF_WIDTH}px`,
                        top: `${-totalDepth / 2}px`,
                        background: "linear-gradient(180deg, #ede2d5 0%, #f5ece0 50%, #e4d6c4 100%)",
                        transform: `translate3d(0, 210px, ${-totalDepth / 2 + 250}px) rotateX(-90deg)`,
                        borderLeft: "8px solid #b89146",
                        borderRight: "8px solid #b89146",
                        backfaceVisibility: "hidden",
                        WebkitBackfaceVisibility: "hidden",
                      }}
                    />

                    {/* LEFT CREAM WALL */}
                    <div
                      aria-hidden
                      style={{
                        position: "absolute",
                        width: `${totalDepth}px`,
                        height: "460px",
                        left: `${-totalDepth / 2}px`,
                        top: "-250px",
                        background: "linear-gradient(180deg, #dfd4c7 0%, #efe6db 55%, #e3d6c6 100%)",
                        transform: `translate3d(${-HALF_WIDTH}px, 0, ${-totalDepth / 2 + 250}px) rotateY(90deg)`,
                        borderBottom: "10px solid #c29a4f",
                        backfaceVisibility: "hidden",
                        WebkitBackfaceVisibility: "hidden",
                      }}
                    />

                    {/* RIGHT CREAM WALL */}
                    <div
                      aria-hidden
                      style={{
                        position: "absolute",
                        width: `${totalDepth}px`,
                        height: "460px",
                        left: `${-totalDepth / 2}px`,
                        top: "-250px",
                        background: "linear-gradient(180deg, #dfd4c7 0%, #efe6db 55%, #e3d6c6 100%)",
                        transform: `translate3d(${HALF_WIDTH}px, 0, ${-totalDepth / 2 + 250}px) rotateY(-90deg)`,
                        borderBottom: "10px solid #c29a4f",
                        backfaceVisibility: "hidden",
                        WebkitBackfaceVisibility: "hidden",
                      }}
                    />

                    {/* FAR BURGUNDY DOORWAY -> 2027 Anniversary */}
                    <div
                      style={{
                        position: "absolute",
                        width: `${HALF_WIDTH * 2}px`,
                        height: "460px",
                        left: `${-HALF_WIDTH}px`,
                        top: "-250px",
                        background: "#4d1228",
                        transform: `translate3d(0, 0, ${-totalDepth + 250}px)`,
                        display: "flex",
                        alignItems: "flex-end",
                        justifyContent: "center",
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          cancelInFlight();
                          setStage("finale");
                        }}
                        className="mb-0 flex h-[280px] w-[260px] cursor-pointer flex-col items-center justify-end border-x-8 border-t-8 border-[#c9a45c] bg-linear-to-b from-[#691936] via-[#c74f72] to-[#ee7595] pb-5 shadow-[0_0_60px_rgba(236,111,140,0.65)]"
                      >
                        <div className="mb-auto mt-5 rounded-md border border-[#d9ba76]/70 bg-ink/90 px-4 py-1 text-[0.62rem] font-bold uppercase tracking-[0.34em] text-[#ecd59c] shadow-[0_0_24px_rgba(217,186,118,0.45)]">
                          2027 Anniversary
                        </div>
                        <span className="rounded-full bg-ink/85 px-4 py-1.5 text-[0.65rem] font-medium uppercase tracking-[0.26em] text-primary">
                          2027 Anniversary →
                        </span>
                      </button>
                    </div>

                    {/* HANGING BURGUNDY PILLARS & GOLD-FRAMED PORTRAITS */}
                    {items.map((item, i) => {
                      const st = stations[i] ?? FALLBACK_STATION;
                      const isLeft = st.side === "left";
                      const rotY = isLeft ? 90 : -90;
                      const isActive = i === safeCurrentIdx;

                      return (
                        <div key={item.key} style={{ transformStyle: "preserve-3d" }}>
                          <div
                            aria-hidden
                            style={{
                              position: "absolute",
                              width: "26px",
                              height: "460px",
                              left: "-13px",
                              top: "-250px",
                              background: "linear-gradient(90deg, #3c0d1f, #601a34, #3c0d1f)",
                              borderBottom: "14px solid #c9a45c",
                              backfaceVisibility: "hidden",
                              WebkitBackfaceVisibility: "hidden",
                              transform: `translate3d(${isLeft ? -HALF_WIDTH + 4 : HALF_WIDTH - 4}px, 0, ${
                                st.frameZ + 270
                              }px) rotateY(${rotY}deg)`,
                            }}
                          />

                          <div
                            ref={(node) => {
                              frameRefs.current[i] = node;
                            }}
                            style={{
                              position: "absolute",
                              width: "240px",
                              height: "300px",
                              left: "-120px",
                              top: "-185px",
                              backfaceVisibility: "hidden",
                              WebkitBackfaceVisibility: "hidden",
                              transform: `translate3d(${st.frameX}px, 0, ${st.frameZ}px) rotateY(${rotY}deg)`,
                            }}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                if (isActive && item.url) openLightboxSafe(i);
                                else navigateToMemory(i);
                              }}
                              className={`relative block size-full cursor-pointer overflow-hidden border-[8px] bg-white p-2 shadow-[0_18px_45px_rgba(0,0,0,0.45)] transition-all duration-300 ${
                                isActive ? "border-[#e6cb86] ring-4 ring-primary/40" : "border-[#b89249]"
                              }`}
                            >
                              {item.url ? (
                                <img
                                  src={item.url}
                                  alt={item.caption || `Memory ${i + 1}`}
                                  className="relative z-10 size-full object-cover"
                                />
                              ) : (
                                <div className="flex size-full items-center justify-center bg-[#2e101a]">
                                  <Heart className="size-8 text-primary/70" />
                                </div>
                              )}
                            </button>
                          </div>
                        </div>
                      );
                    })}

                    {/* === IN-WORLD COUPLE STANDING ON FLOOR & TURNING TO FACE ACTIVE FRAME === */}
                    <div
                      className="pointer-events-none"
                      style={{
                        position: "absolute",
                        left: "-88px",
                        top: "14px",
                        width: "176px",
                        height: "196px",
                        transformOrigin: "50% 100%",
                        transformStyle: "preserve-3d",
                        transform: `translate3d(${couple.x}px, 0, ${couple.z}px) rotateY(${-cameraPose.yaw}deg) rotateX(${-cameraPose.pitch}deg)`,
                        transition: couple.walking
                          ? "transform 580ms cubic-bezier(0.22, 1, 0.36, 1)"
                          : "transform 680ms cubic-bezier(0.22, 1, 0.36, 1)",
                      }}
                    >
                      <MuseumCouple
                        pose={couple.walking || couple.lookAt === "center" ? "walk-away" : "view-photo"}
                        walking={couple.walking}
                        hasBouquet={true}
                        lookAt={couple.lookAt}
                        className="scale-[0.9] sm:scale-[0.98]"
                      />
                    </div>
                  </div>
                </div>

                {/* === BOTTOM SUBTITLE BAR & ARROW PILL NAVIGATION === */}
                <div className="absolute inset-x-0 bottom-0 z-30 flex flex-col items-center gap-3 px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
                  <div className="w-full max-w-xl rounded-md bg-ink/85 px-5 py-3 text-center shadow-xl backdrop-blur-md">
                    <p className="font-display text-sm italic text-primary sm:text-base">
                      Memory {String(safeCurrentIdx + 1).padStart(2, "0")}
                    </p>
                    <p className="mt-0.5 line-clamp-2 font-display text-base italic leading-snug text-foreground sm:text-xl">
                      {activeItem?.caption || "Every little moment with you becomes a story I treasure forever."}
                    </p>
                  </div>

                  {/* Clean ←  VIEW PHOTO  → pill bar */}
                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      type="button"
                      aria-label="Previous memory"
                      disabled={safeCurrentIdx <= 0}
                      onClick={() => navigateToMemory(safeCurrentIdx - 1)}
                      className="inline-flex h-11 w-12 cursor-pointer items-center justify-center rounded-full border border-primary/35 bg-ink/85 text-foreground backdrop-blur-sm transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-35"
                    >
                      <ArrowLeft className="size-5" />
                    </button>

                    {activeItem?.url && (
                      <button
                        type="button"
                        onClick={() => openLightboxSafe(safeCurrentIdx)}
                        className="inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-full border border-primary/45 bg-card/90 px-4 text-xs font-medium uppercase tracking-[0.2em] text-primary backdrop-blur-sm transition-colors hover:border-primary"
                      >
                        <Expand className="size-3.5" /> View photo
                      </button>
                    )}

                    <button
                      type="button"
                      aria-label="Next memory"
                      disabled={safeCurrentIdx >= items.length - 1}
                      onClick={() => navigateToMemory(safeCurrentIdx + 1)}
                      className="inline-flex h-11 w-12 cursor-pointer items-center justify-center rounded-full bg-gold text-primary-foreground shadow-lg transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-35"
                    >
                      <ArrowRight className="size-5" />
                    </button>

                    {safeCurrentIdx >= items.length - 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          cancelInFlight();
                          setStage("finale");
                        }}
                        className="animate-glow inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-full bg-gold px-5 text-xs font-medium uppercase tracking-[0.2em] text-primary-foreground shadow-lg hover:opacity-95"
                      >
                        2027 Anniversary <ArrowRight className="size-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* === STAGE C: 2027 ANNIVERSARY ROOM + FROSTED LOVE LETTER === */}
            {stage === "finale" && (
              <LoveQuestionRoom
                secretNote={secretNote}
                onBackToGallery={() => setStage("corridor")}
                onExit={exitMuseum}
              />
            )}
          </div>,
          document.body,
        )
      : null;

  /* === CLOSED ENTRANCE CARD ON THE MAIN PAGE === */
  return (
    <>
      <div className="mx-auto max-w-2xl">
        <button
          type="button"
          onClick={enterMuseum}
          className="group relative flex w-full cursor-pointer flex-col items-center overflow-hidden rounded-3xl border border-primary/40 bg-linear-to-b from-[#efe7dd]/15 via-card/80 to-ink/95 px-6 pb-8 pt-10 text-center shadow-luxe backdrop-blur-md transition-all duration-500 hover:border-primary/80"
        >
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 h-44 bg-radial from-primary/20 via-transparent to-transparent"
          />
          <p className="eyebrow">Private 3D exhibition</p>
          <h3 className="mt-2 font-queen text-3xl font-medium italic tracking-wide text-gold sm:text-4xl">
            Step inside our museum
          </h3>
          <p className="mt-2 max-w-md text-sm text-muted-foreground">
            Walk with us through a 3D gallery of our favourite memories — with a special surprise waiting at the end.
          </p>

          <div className="relative mt-6 flex w-full max-w-xs items-end justify-center border-b border-primary/25 pb-2">
            <MuseumCouple pose="kneel" className="scale-[0.82]" />
          </div>

          <span className="animate-glow mt-6 inline-flex h-13 items-center gap-3 rounded-full bg-gold px-8 text-xs font-medium uppercase tracking-[0.26em] text-primary-foreground transition-opacity group-hover:opacity-95">
            Enter our 3D gallery
            <ArrowRight className="animate-arrow-nudge size-4" />
          </span>
        </button>
      </div>

      {museumPortal}
      {lightboxPortal}
    </>
  );
}
