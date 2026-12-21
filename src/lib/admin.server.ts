import type { SupabaseClient } from "@supabase/supabase-js";

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Database } from "@/integrations/supabase/types";
import {
  DEFAULT_GATE_PROMPT,
  DEFAULT_REASONS,
  DEFAULT_SECRET_NOTE,
  HER_NAME,
  type AccessGateAdmin,
  type AccessGateUpdate,
  type GateStatus,
  type MusicTrack,
  type Photo,
  type PhotoSet,
  type SavedPlan,
  type SecretNote,
} from "@/lib/anniversary";

const PHOTOS_BUCKET = "photos";
const MUSIC_BUCKET = "music";
const MUSIC_SETTING_KEY = "background_music";
const SECRET_NOTE_KEY = "secret_note";
const REASONS_SETTING_KEY = "reasons";
const ACCESS_GATE_KEY = "access_gate";
const LEGACY_LOVABLE_REF = "hvznkoezpmzbybqmytgi";

type SettingsRow = { key: string; value: unknown };
type SettingsQuery = {
  select: (cols: string) => {
    eq: (col: string, val: string) => {
      maybeSingle: () => Promise<{ data: SettingsRow | null; error: unknown }>;
    };
  };
  upsert: (
    row: { key: string; value: Record<string, unknown>; updated_at: string },
    opts?: { onConflict?: string },
  ) => Promise<{ error: unknown }>;
  delete: () => {
    eq: (col: string, val: string) => Promise<{ error: unknown }>;
  };
};

function settingsTable(): SettingsQuery {
  return (supabaseAdmin as unknown as { from: (t: string) => SettingsQuery }).from("site_settings");
}

function normalizeSignedUrl(signedUrl: string): string {
  // Prefer runtime SUPABASE_URL and never rewrite links to the legacy Lovable Cloud host.
  const runtimeUrl = String(process.env["SUPABASE_URL"] ?? "").trim();
  const viteUrl = String(import.meta.env["VITE_SUPABASE_URL"] ?? "").trim();
  const rawBase =
    runtimeUrl && !runtimeUrl.includes(LEGACY_LOVABLE_REF)
      ? runtimeUrl
      : viteUrl && !viteUrl.includes(LEGACY_LOVABLE_REF)
        ? viteUrl
        : "";
  const publicBase = rawBase.replace(/\/+$/, "");
  const parsed = new URL(signedUrl);
  return publicBase ? publicBase + parsed.pathname + parsed.search : signedUrl;
}

function randomToken(bytes = 12): string {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => b.toString(16).padStart(2, "0")).join("");
}

function normalizePasscode(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

async function sha256Hex(input: string): Promise<string> {
  const encoded = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", encoded);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function makeUnlockProof(gate: AccessGateAdmin): Promise<string> {
  return sha256Hex(`${gate.inviteToken}:${normalizePasscode(gate.passcode)}:naodena-unlocked`);
}

/** Checked with the caller's own client, never the admin one. */
export async function isAdmin(supabase: SupabaseClient<Database>, userId: string): Promise<boolean> {
  const { data, error } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  return !error && data === true;
}

/** Verify a Supabase Auth Bearer JWT directly against Supabase Auth. */
export async function authenticateSupabaseToken(
  authHeader: string | null,
): Promise<{ userId: string; email: string | undefined }> {
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new Error("Unauthorized: Please sign in first.");
  }
  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) {
    throw new Error("Unauthorized: Missing session token.");
  }
  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data.user) {
    throw new Error("Unauthorized: Your session expired. Please sign in again.");
  }
  return { userId: data.user.id, email: data.user.email };
}

/**
 * Authorize only the configured single admin email (when ADMIN_EMAIL is set)
 * or users explicitly granted the 'admin' role in public.user_roles.
 */
export async function isAdminUser(userId: string, email: string | undefined): Promise<boolean> {
  const configuredEmail = process.env["ADMIN_EMAIL"]?.trim().toLowerCase();
  if (configuredEmail) {
    return Boolean(email && email.trim().toLowerCase() === configuredEmail);
  }
  const { data, error } = await supabaseAdmin
    .from("user_roles")
    .select("id")
    .eq("user_id", userId)
    .eq("role", "admin")
    .maybeSingle();
  return !error && Boolean(data);
}

export async function loadAccessGate(): Promise<AccessGateAdmin> {
  const { data } = await settingsTable().select("key, value").eq("key", ACCESS_GATE_KEY).maybeSingle();
  const val = data?.value && typeof data.value === "object" ? (data.value as Record<string, unknown>) : null;

  if (val && typeof val["inviteToken"] === "string" && val["inviteToken"].trim() !== "") {
    const rawReason = val["closedReason"];
    const closedReason: "responded" | "manual" | null =
      rawReason === "responded" || rawReason === "manual" ? rawReason : null;
    return {
      isOpen: val["isOpen"] !== false,
      requireQr: val["requireQr"] !== false,
      inviteToken: val["inviteToken"].trim(),
      passcode: typeof val["passcode"] === "string" && val["passcode"].trim() ? val["passcode"].trim() : HER_NAME,
      promptText:
        typeof val["promptText"] === "string" && val["promptText"].trim()
          ? val["promptText"].trim()
          : DEFAULT_GATE_PROMPT,
      closedReason,
      closedAt: typeof val["closedAt"] === "string" ? val["closedAt"] : null,
    };
  }

  const created: AccessGateAdmin = {
    isOpen: true,
    requireQr: true,
    inviteToken: randomToken(12),
    passcode: HER_NAME,
    promptText: DEFAULT_GATE_PROMPT,
    closedReason: null,
    closedAt: null,
  };
  await settingsTable().upsert(
    {
      key: ACCESS_GATE_KEY,
      value: created as unknown as Record<string, unknown>,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "key" },
  );
  return created;
}

export async function saveAccessGate(update: AccessGateUpdate): Promise<AccessGateAdmin> {
  const current = await loadAccessGate();
  const next: AccessGateAdmin = {
    ...current,
    isOpen: update.isOpen,
    requireQr: update.requireQr,
    passcode: update.passcode.trim(),
    promptText: update.promptText.trim(),
    closedReason: update.isOpen ? null : current.closedReason ?? "manual",
    closedAt: update.isOpen ? null : current.closedAt ?? new Date().toISOString(),
  };
  const { error } = await settingsTable().upsert(
    {
      key: ACCESS_GATE_KEY,
      value: next as unknown as Record<string, unknown>,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "key" },
  );
  if (error) throw new Error("Could not update access settings.");
  return next;
}

export async function rotateInviteToken(): Promise<AccessGateAdmin> {
  const current = await loadAccessGate();
  const next: AccessGateAdmin = {
    ...current,
    inviteToken: randomToken(12),
  };
  const { error } = await settingsTable().upsert(
    {
      key: ACCESS_GATE_KEY,
      value: next as unknown as Record<string, unknown>,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "key" },
  );
  if (error) throw new Error("Could not regenerate QR link.");
  return next;
}

export async function sealSiteAfterResponse(): Promise<void> {
  const current = await loadAccessGate();
  const next: AccessGateAdmin = {
    ...current,
    isOpen: false,
    closedReason: "responded",
    closedAt: new Date().toISOString(),
  };
  await settingsTable().upsert(
    {
      key: ACCESS_GATE_KEY,
      value: next as unknown as Record<string, unknown>,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "key" },
  );
}

export async function checkGateStatus(key: string): Promise<GateStatus> {
  const gate = await loadAccessGate();
  if (gate.requireQr && !safeEqual(key.trim(), gate.inviteToken)) {
    return { status: "qr_required" };
  }
  if (!gate.isOpen) {
    return { status: "closed", reason: gate.closedReason ?? "manual" };
  }
  return { status: "locked", promptText: gate.promptText };
}

export async function verifyUnlockRequest(params: {
  key: string;
  specialName?: string;
  unlockProof?: string;
}): Promise<
  | { ok: true; unlockProof: string }
  | { ok: false; status: "qr_required" | "closed" | "wrong_name"; error: string }
> {
  const gate = await loadAccessGate();
  if (gate.requireQr && !safeEqual(params.key.trim(), gate.inviteToken)) {
    return { ok: false, status: "qr_required", error: "Please scan the heart QR code to open this page." };
  }
  if (!gate.isOpen) {
    return {
      ok: false,
      status: "closed",
      error:
        gate.closedReason === "responded"
          ? "This surprise has already been opened and sealed."
          : "This private surprise is closed right now.",
    };
  }

  const expectedProof = await makeUnlockProof(gate);

  if (params.unlockProof && safeEqual(params.unlockProof.trim(), expectedProof)) {
    return { ok: true, unlockProof: expectedProof };
  }

  if (typeof params.specialName === "string") {
    const submittedHash = await sha256Hex(normalizePasscode(params.specialName));
    const expectedHash = await sha256Hex(normalizePasscode(gate.passcode));
    if (safeEqual(submittedHash, expectedHash)) {
      return { ok: true, unlockProof: expectedProof };
    }
  }

  return { ok: false, status: "wrong_name", error: "That's not quite the special name, my love. Try again." };
}

export async function loadDatePlans(): Promise<SavedPlan[]> {
  const { data, error } = await supabaseAdmin
    .from("date_plans")
    .select("id, plan_date, plan_time, place, food, note, created_at")
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) {
    console.error("Could not load date plans", error);
    throw new Error("Could not load her choices.");
  }
  return data.map((row) => ({
    id: row.id,
    planDate: row.plan_date,
    planTime: row.plan_time,
    place: row.place,
    food: row.food,
    note: row.note ?? "",
    createdAt: row.created_at,
  }));
}

export async function loadPhotos(): Promise<PhotoSet> {
  const empty: PhotoSet = { hero: null, gallery: [] };
  const { data: rows, error } = await supabaseAdmin
    .from("photos")
    .select("id, slot, storage_path")
    .order("created_at", { ascending: true });
  if (error) {
    console.error("Could not list photos", error);
    return empty;
  }
  if (rows.length === 0) return empty;

  const { data: signed, error: signError } = await supabaseAdmin.storage.from(PHOTOS_BUCKET).createSignedUrls(
    rows.map((row) => row.storage_path),
    60 * 60 * 24,
  );
  if (signError) {
    console.error("Could not sign photo links", signError);
    return empty;
  }
  const urlByPath = new Map<string, string>();
  for (const item of signed) {
    if (!item.path || !item.signedUrl) continue;
    urlByPath.set(item.path, normalizeSignedUrl(item.signedUrl));
  }

  let hero: Photo | null = null;
  const gallery: Photo[] = [];
  for (const row of rows) {
    const url = urlByPath.get(row.storage_path);
    if (!url) continue;
    if (row.slot === "hero") hero = { id: row.id, url };
    else gallery.push({ id: row.id, url });
  }
  return { hero, gallery };
}

export async function removePhotoRows(rows: Array<{ id: string; storage_path: string }>): Promise<void> {
  if (rows.length === 0) return;
  await supabaseAdmin.storage.from(PHOTOS_BUCKET).remove(rows.map((row) => row.storage_path));
  await supabaseAdmin
    .from("photos")
    .delete()
    .in(
      "id",
      rows.map((row) => row.id),
    );
}

export async function storePhoto(slot: "hero" | "gallery", file: File, path: string): Promise<string | null> {
  const { error: uploadError } = await supabaseAdmin.storage
    .from(PHOTOS_BUCKET)
    .upload(path, file, { contentType: file.type, upsert: false });
  if (uploadError) {
    console.error("Photo upload failed", uploadError);
    return "The photo could not be saved. Please try again.";
  }
  const { error } = await supabaseAdmin.from("photos").insert({ slot, storage_path: path });
  if (error) {
    console.error("Photo row failed", error);
    await supabaseAdmin.storage.from(PHOTOS_BUCKET).remove([path]);
    return "The photo could not be saved. Please try again.";
  }
  return null;
}

export async function photoRows(slot: "hero" | "gallery") {
  const { data, error } = await supabaseAdmin.from("photos").select("id, storage_path").eq("slot", slot);
  if (error) throw new Error("Could not read the photos.");
  return data;
}

export async function photoRowById(id: string) {
  const { data } = await supabaseAdmin.from("photos").select("id, storage_path").eq("id", id).maybeSingle();
  return data;
}

export async function insertPlan(plan: {
  plan_date: string;
  plan_time: string;
  place: string;
  food: string;
  note: string | null;
}): Promise<boolean> {
  const { error } = await supabaseAdmin.from("date_plans").insert(plan);
  if (error) console.error("Could not save the date plan", error);
  return !error;
}

export async function loadMusic(): Promise<MusicTrack | null> {
  const { data, error } = await settingsTable().select("key, value").eq("key", MUSIC_SETTING_KEY).maybeSingle();
  if (error || !data || !data.value || typeof data.value !== "object") return null;
  const val = data.value as Record<string, unknown>;
  const storagePath = typeof val["storagePath"] === "string" ? val["storagePath"] : "";
  if (!storagePath) return null;
  const title = typeof val["title"] === "string" && val["title"].trim() ? val["title"].trim() : "Our Song";
  const fileName = typeof val["fileName"] === "string" ? val["fileName"] : "song";

  const { data: signed, error: signError } = await supabaseAdmin.storage
    .from(MUSIC_BUCKET)
    .createSignedUrl(storagePath, 60 * 60 * 24);
  if (signError || !signed?.signedUrl) {
    console.error("Could not sign music link", signError);
    return null;
  }
  return {
    url: normalizeSignedUrl(signed.signedUrl),
    title,
    fileName,
    storagePath,
  };
}

export async function storeMusic(file: File, title: string, contentType: string, ext: string): Promise<string | null> {
  const existing = await settingsTable().select("key, value").eq("key", MUSIC_SETTING_KEY).maybeSingle();
  const prevPath =
    existing.data?.value && typeof existing.data.value === "object"
      ? String((existing.data.value as Record<string, unknown>)["storagePath"] ?? "")
      : "";

  const newPath = `track-${crypto.randomUUID()}.${ext}`;
  const { error: uploadError } = await supabaseAdmin.storage
    .from(MUSIC_BUCKET)
    .upload(newPath, file, { contentType, upsert: false });
  if (uploadError) {
    console.error("Music upload failed", uploadError);
    return "The song could not be uploaded. Try an MP3 or M4A under 15 MB.";
  }

  const cleanTitle = title.trim() || file.name.replace(/\.[^.]+$/, "") || "Our Song";
  const { error: saveError } = await settingsTable().upsert(
    {
      key: MUSIC_SETTING_KEY,
      value: {
        storagePath: newPath,
        title: cleanTitle.slice(0, 80),
        fileName: file.name.slice(0, 120),
      },
      updated_at: new Date().toISOString(),
    },
    { onConflict: "key" },
  );
  if (saveError) {
    console.error("Music setting save failed", saveError);
    await supabaseAdmin.storage.from(MUSIC_BUCKET).remove([newPath]);
    return "The song could not be saved. Please try again.";
  }

  if (prevPath) {
    await supabaseAdmin.storage.from(MUSIC_BUCKET).remove([prevPath]);
  }
  return null;
}

export async function removeMusic(): Promise<void> {
  const existing = await settingsTable().select("key, value").eq("key", MUSIC_SETTING_KEY).maybeSingle();
  const prevPath =
    existing.data?.value && typeof existing.data.value === "object"
      ? String((existing.data.value as Record<string, unknown>)["storagePath"] ?? "")
      : "";
  if (prevPath) {
    await supabaseAdmin.storage.from(MUSIC_BUCKET).remove([prevPath]);
  }
  await settingsTable().delete().eq("key", MUSIC_SETTING_KEY);
}

export async function loadSecretNote(): Promise<SecretNote> {
  const { data, error } = await settingsTable().select("key, value").eq("key", SECRET_NOTE_KEY).maybeSingle();
  if (error || !data || !data.value || typeof data.value !== "object") return DEFAULT_SECRET_NOTE;
  const val = data.value as Record<string, unknown>;
  const title = typeof val["title"] === "string" && val["title"].trim() ? val["title"].trim() : DEFAULT_SECRET_NOTE.title;
  const message =
    typeof val["message"] === "string" && val["message"].trim() ? val["message"].trim() : DEFAULT_SECRET_NOTE.message;
  const signature = typeof val["signature"] === "string" ? val["signature"].trim() : DEFAULT_SECRET_NOTE.signature;
  return { title, message, signature };
}

export async function saveSecretNote(note: SecretNote): Promise<boolean> {
  const { error } = await settingsTable().upsert(
    {
      key: SECRET_NOTE_KEY,
      value: { title: note.title, message: note.message, signature: note.signature },
      updated_at: new Date().toISOString(),
    },
    { onConflict: "key" },
  );
  if (error) console.error("Could not save secret note", error);
  return !error;
}

export async function loadReasons(): Promise<string[]> {
  const { data, error } = await settingsTable().select("key, value").eq("key", REASONS_SETTING_KEY).maybeSingle();
  if (error || !data || !data.value || typeof data.value !== "object") return [...DEFAULT_REASONS];
  const val = data.value as Record<string, unknown>;
  const raw = val["items"];
  if (!Array.isArray(raw)) return [...DEFAULT_REASONS];
  const items = raw
    .map((item) => (typeof item === "string" ? item.trim() : ""))
    .filter((item) => item.length > 0)
    .slice(0, 12);
  return items.length > 0 ? items : [...DEFAULT_REASONS];
}

export async function saveReasons(items: string[]): Promise<boolean> {
  const clean = items.map((item) => item.trim()).filter((item) => item.length > 0).slice(0, 12);
  const { error } = await settingsTable().upsert(
    {
      key: REASONS_SETTING_KEY,
      value: { items: clean },
      updated_at: new Date().toISOString(),
    },
    { onConflict: "key" },
  );
  if (error) console.error("Could not save reasons", error);
  return !error;
}
