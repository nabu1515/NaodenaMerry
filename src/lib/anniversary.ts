import { z } from "zod";

export const HER_NAME = "Mi Reina";
/** The anniversary day, local time. */
export const ANNIVERSARY_ISO = "2027-01-06";
export const MAX_GALLERY_PHOTOS = 10;
export const MAX_MUSIC_SIZE_BYTES = 15 * 1024 * 1024;
export const DEFAULT_MAX_OPENS = 2;

export const TIME_OPTIONS = ["6:00 PM", "7:00 PM", "8:00 PM", "9:00 PM"] as const;

export const PLACE_OPTIONS = [
  { label: "Rooftop under the stars", hint: "City lights and a blanket for two" },
  { label: "Candlelit restaurant", hint: "A quiet corner table" },
  { label: "By the water", hint: "A long walk, then dinner" },
  { label: "Cozy night at home", hint: "I cook, you relax" },
] as const;

export const FOOD_OPTIONS = [
  { label: "Italian", hint: "Pasta, wine, tiramisu" },
  { label: "Sushi", hint: "Fresh and delicate" },
  { label: "Steak & red wine", hint: "Classic and rich" },
  { label: "Surprise me", hint: "I'll choose something you love" },
] as const;

export const plannerOptionSchema = z.object({
  label: z.string().trim().min(1, "Add a name").max(80),
  hint: z.string().trim().max(120).default(""),
});
export type PlannerOption = z.infer<typeof plannerOptionSchema>;

export const plannerOptionsSchema = z.object({
  places: z.array(plannerOptionSchema).min(1, "Add at least one place").max(10),
  foods: z.array(plannerOptionSchema).min(1, "Add at least one food option").max(10),
});
export type PlannerOptions = z.infer<typeof plannerOptionsSchema>;

export const DEFAULT_PLANNER_OPTIONS: PlannerOptions = {
  places: PLACE_OPTIONS.map((item) => ({ label: item.label, hint: item.hint })),
  foods: FOOD_OPTIONS.map((item) => ({ label: item.label, hint: item.hint })),
};

export const planSchema = z.object({
  planDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date"),
  planTime: z.string().trim().min(1, "Pick a time").max(40),
  place: z.string().trim().min(1, "Pick a place").max(120),
  food: z.string().trim().min(1, "Pick the food").max(120),
  note: z.string().trim().max(500),
});
export type PlanInput = z.infer<typeof planSchema>;

export const secretNoteSchema = z.object({
  title: z.string().trim().min(1, "Add a title").max(100),
  message: z.string().trim().min(1, "Write your secret note").max(1000),
  signature: z.string().trim().max(80),
});
export type SecretNote = z.infer<typeof secretNoteSchema>;

export const DEFAULT_SECRET_NOTE: SecretNote = {
  title: "One more little secret",
  message:
    "Close your eyes for a second and remember our very first smile together. If I could choose a thousand lifetimes, I would find you in every single one of them — and fall in love with you all over again.",
  signature: "All my love, always",
};

export const DEFAULT_GATE_PROMPT = "Before you enter, whisper the special name I call you…";

export const DEFAULT_REASONS = [
  "The way you laugh before you finish the joke.",
  "How every ordinary day feels softer with you in it.",
  "You believe in me, even on the days I don't.",
  "Your hand finding mine without looking.",
  "The way you make any place feel like home.",
  "Because with you, I am the best version of me.",
] as const;

export const reasonsSchema = z
  .array(z.string().trim().min(1, "Each reason needs text").max(240))
  .min(1, "Add at least one reason")
  .max(12, "Up to 12 reasons fit best");

export const accessGateUpdateSchema = z.object({
  isOpen: z.boolean(),
  requireQr: z.boolean(),
  passcode: z.string().trim().min(1, "Enter a special name").max(80),
  promptText: z.string().trim().min(1, "Enter a prompt message").max(200),
  maxOpens: z.number().int().min(1).max(20).default(DEFAULT_MAX_OPENS),
  resetOpenCount: z.boolean().optional(),
});
export type AccessGateUpdate = z.infer<typeof accessGateUpdateSchema>;

export type ClosedReason = "responded" | "manual" | "limit_reached";

export type AccessGateAdmin = {
  isOpen: boolean;
  requireQr: boolean;
  inviteToken: string;
  passcode: string;
  promptText: string;
  maxOpens: number;
  openCount: number;
  closedReason: ClosedReason | null;
  closedAt: string | null;
};

export type GateStatus =
  | { status: "qr_required" }
  | { status: "closed"; reason: ClosedReason }
  | { status: "locked"; promptText: string };

/** The gallery holds at most 10 photos; the opening picture is counted separately. */
export function canAddGalleryPhoto(currentCount: number): boolean {
  return currentCount < MAX_GALLERY_PHOTOS;
}

export type Photo = { id: string; url: string; caption?: string };
export type PhotoSet = { hero: Photo | null; gallery: Photo[] };
export type MusicTrack = { url: string; title: string; fileName: string; storagePath: string };
export type SiteExtras = { music: MusicTrack | null; secretNote: SecretNote };
export type UnlockedContent = {
  photos: PhotoSet;
  music: MusicTrack | null;
  secretNote: SecretNote;
  reasons: string[];
  plannerOptions: PlannerOptions;
};
export type SavedPlan = {
  id: string;
  planDate: string;
  planTime: string;
  place: string;
  food: string;
  note: string;
  createdAt: string;
};
