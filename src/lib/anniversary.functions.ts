import { createMiddleware, createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";

import {
  DEFAULT_SECRET_NOTE,
  MAX_MUSIC_SIZE_BYTES,
  canAddGalleryPhoto,
  planSchema,
  secretNoteSchema,
  type MusicTrack,
  type PhotoSet,
  type SavedPlan,
  type SecretNote,
  type SiteExtras,
} from "@/lib/anniversary";

import {
  authenticateSupabaseToken,
  insertPlan,
  isAdminUser,
  loadDatePlans,
  loadMusic,
  loadPhotos,
  loadSecretNote,
  photoRowById,
  photoRows,
  removeMusic,
  removePhotoRows,
  saveSecretNote,
  storeMusic,
  storePhoto,
} from "./admin.server";

const ALLOWED_AUDIO_EXTENSIONS = new Set(["mp3", "m4a", "wav", "ogg", "webm", "aac"]);
const AUDIO_MIME_BY_EXT: Record<string, string> = {
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
  wav: "audio/wav",
  ogg: "audio/ogg",
  webm: "audio/webm",
  aac: "audio/aac",
};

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

/** Public: background music and the secret envelope note. */
export const getSiteExtras = createServerFn({ method: "GET" }).handler(async (): Promise<SiteExtras> => {
  try {
    const [music, secretNote] = await Promise.all([loadMusic(), loadSecretNote()]);
    return { music, secretNote };
  } catch (error) {
    console.error("Could not load site extras", error);
    return { music: null, secretNote: DEFAULT_SECRET_NOTE };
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

export type AdminData = {
  isAdmin: boolean;
  plans: SavedPlan[];
  photos: PhotoSet;
  music: MusicTrack | null;
  secretNote: SecretNote;
};

/** Owner only: her choices, photos, background music, and secret note. */
export const getAdminData = createServerFn({ method: "GET" })
  .middleware([requireSupabaseUser])
  .handler(async ({ context }): Promise<AdminData> => {
    const none: AdminData = {
      isAdmin: false,
      plans: [],
      photos: { hero: null, gallery: [] },
      music: null,
      secretNote: DEFAULT_SECRET_NOTE,
    };
    if (!(await isAdminUser(context.userId, context.userEmail))) return none;
    const [plans, photos, music, secretNote] = await Promise.all([
      loadDatePlans(),
      loadPhotos(),
      loadMusic(),
      loadSecretNote(),
    ]);
    return { isAdmin: true, plans, photos, music, secretNote };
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

/** Owner only: upload or replace the background song (MP3/M4A/WAV/OGG/WebM/AAC up to 15 MB). */
export const uploadMusic = createServerFn({ method: "POST" })
  .middleware([requireSupabaseUser])
  .inputValidator((d) => {
    if (!(d instanceof FormData)) throw new Error("Expected an audio upload.");
    const file = d.get("file");
    if (!(file instanceof File)) throw new Error("Expected an audio upload.");
    if (file.size > MAX_MUSIC_SIZE_BYTES) {
      throw new Error("That song is too large (max 15 MB).");
    }
    const rawExt = file.name.split(".").pop()?.toLowerCase() ?? "";
    const ext = ALLOWED_AUDIO_EXTENSIONS.has(rawExt) ? rawExt : "";
    const hasAudioMime = file.type.startsWith("audio/");
    if (!ext && !hasAudioMime) {
      throw new Error("Only MP3, M4A, WAV, OGG, AAC or WebM audio files work here.");
    }
    const finalExt = ext || "mp3";
    const contentType = AUDIO_MIME_BY_EXT[finalExt] ?? "audio/mpeg";
    const title = String(d.get("title") ?? "").trim().slice(0, 80);
    return { file, title, contentType, ext: finalExt };
  })
  .handler(async ({ data, context }): Promise<UploadResult> => {
    if (!(await isAdminUser(context.userId, context.userEmail))) {
      return { ok: false, error: "Only the owner can change the music." };
    }
    const error = await storeMusic(data.file, data.title, data.contentType, data.ext);
    if (error) return { ok: false, error };
    return { ok: true };
  });

export const deleteMusic = createServerFn({ method: "POST" })
  .middleware([requireSupabaseUser])
  .handler(async ({ context }): Promise<{ ok: boolean }> => {
    if (!(await isAdminUser(context.userId, context.userEmail))) return { ok: false };
    await removeMusic();
    return { ok: true };
  });

export const updateSecretNote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseUser])
  .inputValidator((d) => secretNoteSchema.parse(d))
  .handler(async ({ data, context }): Promise<{ ok: boolean }> => {
    if (!(await isAdminUser(context.userId, context.userEmail))) return { ok: false };
    const ok = await saveSecretNote(data);
    return { ok };
  });
