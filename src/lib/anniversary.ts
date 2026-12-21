import { z } from "zod";

export const HER_NAME = "Mi Reina";
/** The anniversary day, local time. */
export const ANNIVERSARY_ISO = "2027-01-06";
export const MAX_GALLERY_PHOTOS = 10;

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

export const planSchema = z.object({
  planDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date"),
  planTime: z.string().trim().min(1, "Pick a time").max(40),
  place: z.string().trim().min(1, "Pick a place").max(120),
  food: z.string().trim().min(1, "Pick the food").max(120),
  note: z.string().trim().max(500),
});
export type PlanInput = z.infer<typeof planSchema>;

/** The gallery holds at most 10 photos; the opening picture is counted separately. */
export function canAddGalleryPhoto(currentCount: number): boolean {
  return currentCount < MAX_GALLERY_PHOTOS;
}

export type Photo = { id: string; url: string };
export type PhotoSet = { hero: Photo | null; gallery: Photo[] };
export type SavedPlan = {
  id: string;
  planDate: string;
  planTime: string;
  place: string;
  food: string;
  note: string;
  createdAt: string;
};
