import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { canAddGalleryPhoto, planSchema, type PhotoSet, type SavedPlan } from "@/lib/anniversary";

import {
  insertPlan,
  isAdmin,
  loadPhotos,
  photoRowById,
  photoRows,
  removePhotoRows,
  storePhoto,
} from "./admin.server";

/** Public: the photos shown on her page. */
export const getPhotos = createServerFn({ method: "GET" }).handler(async (): Promise<PhotoSet> => {
  try {
    return await loadPhotos();
  } catch (error) {
    console.error("Could not load photos", error);
    return { hero: null, gallery: [] };
  }
});

/** Public: she sends her choices for the night. Nothing is returned to her browser. */
export const submitPlan = createServerFn({ method: "POST" })
  .inputValidator((d) => planSchema.parse(d))
  .handler(async ({ data }): Promise<{ ok: boolean }> => {
    const ok = await insertPlan({
      plan_date: data.planDate,
      plan_time: data.planTime,
      place: data.place,
      food: data.food,
      note: data.note === "" ? null : data.note,
    });
    return { ok };
  });

export type AdminData = { isAdmin: boolean; plans: SavedPlan[]; photos: PhotoSet };

/** Owner only: her choices and the photos. */
export const getAdminData = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<AdminData> => {
    const none: AdminData = { isAdmin: false, plans: [], photos: { hero: null, gallery: [] } };
    if (!(await isAdmin(context.supabase, context.userId))) return none;
    const { data, error } = await context.supabase
      .from("date_plans")
      .select("id, plan_date, plan_time, place, food, note, created_at")
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) throw new Error("Could not load her choices.");
    return {
      isAdmin: true,
      plans: data.map((row) => ({
        id: row.id,
        planDate: row.plan_date,
        planTime: row.plan_time,
        place: row.place,
        food: row.food,
        note: row.note ?? "",
        createdAt: row.created_at,
      })),
      photos: await loadPhotos(),
    };
  });

type UploadResult = { ok: true } | { ok: false; error: string };

/** Owner only: add a gallery photo (10 at most) or replace the opening picture. */
export const uploadPhoto = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => {
    if (!(d instanceof FormData)) throw new Error("Expected a photo upload.");
    const slot = z.enum(["hero", "gallery"]).parse(d.get("slot"));
    const file = d.get("file");
    if (!(file instanceof File)) throw new Error("Expected a photo upload.");
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      throw new Error("Only JPG, PNG or WebP photos work here.");
    }
    if (file.size > 5 * 1024 * 1024) throw new Error("That photo is too large.");
    return { slot, file };
  })
  .handler(async ({ data, context }): Promise<UploadResult> => {
    if (!(await isAdmin(context.supabase, context.userId))) {
      return { ok: false, error: "Only the owner can add photos." };
    }
    const existing = await photoRows(data.slot);
    if (data.slot === "gallery" && !canAddGalleryPhoto(existing.length)) {
      return { ok: false, error: "The gallery is full. Remove a photo to add another." };
    }
    const error = await storePhoto(data.slot, data.file, `${data.slot}/${crypto.randomUUID()}.jpg`);
    if (error) return { ok: false, error };
    // The opening picture is a single photo: the new one replaces the old.
    if (data.slot === "hero") await removePhotoRows(existing);
    return { ok: true };
  });

export const deletePhoto = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }): Promise<{ ok: boolean }> => {
    if (!(await isAdmin(context.supabase, context.userId))) return { ok: false };
    const row = await photoRowById(data.id);
    if (row) await removePhotoRows([row]);
    return { ok: true };
  });
