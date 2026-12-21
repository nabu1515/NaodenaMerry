import { createMiddleware, createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";

import {
  DEFAULT_PLANNER_OPTIONS,
  DEFAULT_REASONS,
  DEFAULT_SECRET_NOTE,
  MAX_MUSIC_SIZE_BYTES,
  accessGateUpdateSchema,
  canAddGalleryPhoto,
  planSchema,
  plannerOptionsSchema,
  reasonsSchema,
  secretNoteSchema,
  type AccessGateAdmin,
  type GateStatus,
  type MusicTrack,
  type PhotoSet,
  type PlannerOptions,
  type SavedPlan,
  type SecretNote,
  type SiteExtras,
  type UnlockedContent,
} from "@/lib/anniversary";

import {
  authenticateSupabaseToken,
  checkGateStatus,
  insertPlan,
  isAdminUser,
  loadAccessGate,
  loadDatePlans,
  loadMusic,
  loadPhotos,
  loadPlannerOptions,
  loadReasons,
  loadSecretNote,
  photoRowById,
  photoRows,
  removeDatePlan,
  removeMusic,
  removePhotoRows,
  rotateInviteToken,
  saveAccessGate,
  savePlannerOptions,
  saveReasons,
  saveSecretNote,
  sealSiteAfterResponse,
  storeMusic,
  storePhoto,
  updatePhotoCaption,
  verifyUnlockRequest,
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

/** Public gate check: never leaks inviteToken, passcode, photos, music, or secret note. */
export const checkInviteGate = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ key: z.string().max(120).default("") }).parse(d))
  .handler(async ({ data }): Promise<GateStatus> => {
    try {
      return await checkGateStatus(data.key);
    } catch (error) {
      console.error("Could not check invite gate", error);
      return { status: "qr_required" };
    }
  });

export type UnlockResult =
  | { ok: true; unlockProof: string; content: UnlockedContent }
  | { ok: false; status: "qr_required" | "closed" | "wrong_name"; error: string };

/** Unlocks the surprise content only when QR key + special name (or valid proof) match and site is open. */
export const unlockSurprise = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        key: z.string().max(120).default(""),
        specialName: z.string().max(100).optional(),
        unlockProof: z.string().max(128).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }): Promise<UnlockResult> => {
    const check = await verifyUnlockRequest({ ...data, countFreshOpen: true });
    if (!check.ok) return check;
    const [photos, music, secretNote, reasons, plannerOptions] = await Promise.all([
      loadPhotos(),
      loadMusic(),
      loadSecretNote(),
      loadReasons(),
      loadPlannerOptions(),
    ]);
    return {
      ok: true,
      unlockProof: check.unlockProof,
      content: { photos, music, secretNote, reasons, plannerOptions },
    };
  });

/** Legacy endpoint kept locked so unauthenticated scrapers cannot pull photos. */
export const getPhotos = createServerFn({ method: "GET" }).handler(async (): Promise<PhotoSet> => {
  return { hero: null, gallery: [] };
});

/** Legacy endpoint kept locked so unauthenticated scrapers cannot pull extras. */
export const getSiteExtras = createServerFn({ method: "GET" }).handler(async (): Promise<SiteExtras> => {
  return { music: null, secretNote: DEFAULT_SECRET_NOTE };
});

/** Saves her response and automatically shuts down (seals) the site until reopened in /admin. */
export const submitPlan = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    planSchema
      .extend({
        key: z.string().max(120).default(""),
        unlockProof: z.string().max(128).default(""),
      })
      .parse(d),
  )
  .handler(async ({ data }): Promise<{ ok: boolean; error?: string }> => {
    const check = await verifyUnlockRequest({ key: data.key, unlockProof: data.unlockProof });
    if (!check.ok) {
      return { ok: false, error: check.error };
    }
    const ok = await insertPlan({
      plan_date: data.planDate,
      plan_time: data.planTime,
      place: data.place,
      food: data.food,
      note: data.note === "" ? null : data.note,
    });
    if (!ok) return { ok: false, error: "Could not save your choices. Please try again." };
    await sealSiteAfterResponse();
    return { ok: true };
  });

export type AdminData = {
  isAdmin: boolean;
  plans: SavedPlan[];
  photos: PhotoSet;
  music: MusicTrack | null;
  secretNote: SecretNote;
  reasons: string[];
  plannerOptions: PlannerOptions;
  accessGate: AccessGateAdmin | null;
};

/** Owner only: her choices, photos, background music, secret note, reasons, planner options, and access gate. */
export const getAdminData = createServerFn({ method: "GET" })
  .middleware([requireSupabaseUser])
  .handler(async ({ context }): Promise<AdminData> => {
    const none: AdminData = {
      isAdmin: false,
      plans: [],
      photos: { hero: null, gallery: [] },
      music: null,
      secretNote: DEFAULT_SECRET_NOTE,
      reasons: [...DEFAULT_REASONS],
      plannerOptions: DEFAULT_PLANNER_OPTIONS,
      accessGate: null,
    };
    if (!(await isAdminUser(context.userId, context.userEmail))) return none;
    const [plans, photos, music, secretNote, reasons, plannerOptions, accessGate] = await Promise.all([
      loadDatePlans(),
      loadPhotos(),
      loadMusic(),
      loadSecretNote(),
      loadReasons(),
      loadPlannerOptions(),
      loadAccessGate(),
    ]);
    return { isAdmin: true, plans, photos, music, secretNote, reasons, plannerOptions, accessGate };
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

export const updateAccessGate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseUser])
  .inputValidator((d) => accessGateUpdateSchema.parse(d))
  .handler(async ({ data, context }): Promise<{ ok: boolean; accessGate?: AccessGateAdmin }> => {
    if (!(await isAdminUser(context.userId, context.userEmail))) return { ok: false };
    const accessGate = await saveAccessGate(data);
    return { ok: true, accessGate };
  });

export const regenerateQrLink = createServerFn({ method: "POST" })
  .middleware([requireSupabaseUser])
  .handler(async ({ context }): Promise<{ ok: boolean; accessGate?: AccessGateAdmin }> => {
    if (!(await isAdminUser(context.userId, context.userEmail))) return { ok: false };
    const accessGate = await rotateInviteToken();
    return { ok: true, accessGate };
  });

export const updateReasons = createServerFn({ method: "POST" })
  .middleware([requireSupabaseUser])
  .inputValidator((d) => reasonsSchema.parse(d))
  .handler(async ({ data, context }): Promise<{ ok: boolean }> => {
    if (!(await isAdminUser(context.userId, context.userEmail))) return { ok: false };
    const ok = await saveReasons(data);
    return { ok };
  });

export const savePhotoCaption = createServerFn({ method: "POST" })
  .middleware([requireSupabaseUser])
  .inputValidator((d) =>
    z
      .object({
        id: z.string().uuid(),
        caption: z.string().trim().max(180),
      })
      .parse(d),
  )
  .handler(async ({ data, context }): Promise<{ ok: boolean }> => {
    if (!(await isAdminUser(context.userId, context.userEmail))) return { ok: false };
    const ok = await updatePhotoCaption(data.id, data.caption);
    return { ok };
  });

export const updatePlannerOptions = createServerFn({ method: "POST" })
  .middleware([requireSupabaseUser])
  .inputValidator((d) => plannerOptionsSchema.parse(d))
  .handler(async ({ data, context }): Promise<{ ok: boolean }> => {
    if (!(await isAdminUser(context.userId, context.userEmail))) return { ok: false };
    const ok = await savePlannerOptions(data);
    return { ok };
  });

export const deletePlan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseUser])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }): Promise<{ ok: boolean }> => {
    if (!(await isAdminUser(context.userId, context.userEmail))) return { ok: false };
    const ok = await removeDatePlan(data.id);
    return { ok };
  });
