import { createMiddleware, createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";

import { canAddGalleryPhoto, planSchema, type PhotoSet, type SavedPlan } from "@/lib/anniversary";

import {
  authenticateSupabaseToken,
  insertPlan,
  isAdminUser,
  loadDatePlans,
  loadPhotos,
  photoRowById,
  photoRows,
  removePhotoRows,
  storePhoto,
} from "./admin.server";

const requireSupabaseUser = createMiddleware({ type: "function" }).server(async ({ next }) => {
  const request = getRequest();
  const user = await authenticateSupabaseToken(request?.headers?.get("authorization") ?? null);
  return next({
    context: {
      userId: user.userId,
      userEmail: user.email,
    },
  });
});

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
  .middleware([requireSupabaseUser])
  .handler(async ({ context }): Promise<AdminData> => {
    const none: AdminData = { isAdmin: false, plans: [], photos: { hero: null, gallery: [] } };
    if (!(await isAdminUser(context.userId, context.userEmail))) return none;
    const [plans, photos] = await Promise.all([loadDatePlans(), loadPhotos()]);
    return { isAdmin: true, plans, photos };
  });

type UploadResult = { ok: true } | { ok: false; error: string };

/** Owner only: add a gallery photo (10 at most) or replace the opening picture. */
export const uploadPhoto = createServerFn({ method: "POST" })
  .middleware([requireSupabaseUser])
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
    if (!(await isAdminUser(context.userId, context.userEmail))) {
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
  .middleware([requireSupabaseUser])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }): Promise<{ ok: boolean }> => {
    if (!(await isAdminUser(context.userId, context.userEmail))) return { ok: false };
    const row = await photoRowById(data.id);
    if (row) await removePhotoRows([row]);
    return { ok: true };
  });
