import type { SupabaseClient } from "@supabase/supabase-js";

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Database } from "@/integrations/supabase/types";
import {
  DEFAULT_GATE_PROMPT,
  DEFAULT_MAX_OPENS,
  DEFAULT_PLANNER_OPTIONS,
  DEFAULT_REASONS,
  DEFAULT_SECRET_NOTE,
  HER_NAME,
  type AccessGateAdmin,
  type AccessGateUpdate,
  type ClosedReason,
  type GateStatus,
  type MusicTrack,
  type Photo,
  type PhotoSet,
  type PlannerOption,
  type PlannerOptions,
  type SavedPlan,
  type SecretNote,
} from "@/lib/anniversary";

const PHOTOS_BUCKET = "photos";
const MUSIC_BUCKET = "music";
const MUSIC_SETTING_KEY = "background_music";
const SECRET_NOTE_KEY = "secret_note";
const REASONS_SETTING_KEY = "reasons";
const PLANNER_OPTIONS_KEY = "planner_options";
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
 * Authorize users explicitly granted the 'admin' role in public.user_roles,
 * or whose verified email appears in ADMIN_EMAIL (supports comma-separated list).
 */
export async function isAdminUser(userId: string, email: string | undefined): Promise<boolean> {
  const { data, error } = await supabaseAdmin
    .from("user_roles")
    .select("id")
    .eq("user_id", userId)
    .eq("role", "admin")
    .maybeSingle();
  if (!error && data) return true;

  const normalizedEmail = email?.trim().toLowerCase();
  if (!normalizedEmail) return false;
  const configuredList = (process.env["ADMIN_EMAIL"] ?? "")
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
  return configuredList.includes(normalizedEmail);
}

export async function loadAccessGate(): Promise<AccessGateAdmin> {
  const { data } = await settingsTable().select("key, value").eq("key", ACCESS_GATE_KEY).maybeSingle();
  const val = data?.value && typeof data.value === "object" ? (data.value as Record<string, unknown>) : null;

  if (val && typeof val["inviteToken"] === "string" && val["inviteToken"].trim() !== "") {
    const rawReason = val["closedReason"];
    const closedReason: ClosedReason | null =
      rawReason === "responded" || rawReason === "manual" || rawReason === "limit_reached" ? rawReason : null;
    const rawMax = Number(val["maxOpens"]);
    const rawCount = Number(val["openCount"]);
    const maxOpens = Number.isFinite(rawMax) && rawMax >= 1 ? Math.min(20, Math.floor(rawMax)) : DEFAULT_MAX_OPENS;
    const openCount = Number.isFinite(rawCount) && rawCount >= 0 ? Math.floor(rawCount) : 0;
    return {
      isOpen: val["isOpen"] !== false,
      requireQr: val["requireQr"] !== false,
      inviteToken: val["inviteToken"].trim(),
      passcode: typeof val["passcode"] === "string" && val["passcode"].trim() ? val["passcode"].trim() : HER_NAME,
      promptText:
        typeof val["promptText"] === "string" && val["promptText"].trim()
          ? val["promptText"].trim()
          : DEFAULT_GATE_PROMPT,
      maxOpens,
      openCount,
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
    maxOpens: DEFAULT_MAX_OPENS,
    openCount: 0,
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
  const reopening = !current.isOpen && update.isOpen;
  const shouldResetCount = Boolean(update.resetOpenCount) || reopening;
  const next: AccessGateAdmin = {
    ...current,
    isOpen: update.isOpen,
    requireQr: update.requireQr,
    passcode: update.passcode.trim(),
    promptText: update.promptText.trim(),
    maxOpens: Math.min(20, Math.max(1, Math.floor(update.maxOpens))),
    openCount: shouldResetCount ? 0 : current.openCount,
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
    openCount: 0,
    closedReason: current.closedReason === "limit_reached" ? null : current.closedReason,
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
  if (gate.openCount >= gate.maxOpens) {
    return { status: "closed", reason: "limit_reached" };
  }
  return { status: "locked", promptText: gate.promptText };
}

export async function verifyUnlockRequest(params: {
  key: string;
  specialName?: string;
  unlockProof?: string;
  countFreshOpen?: boolean;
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
          : gate.closedReason === "limit_reached"
            ? "This private key has already been used all allowed times."
            : "This private surprise is closed right now.",
    };
  }

  const expectedProof = await makeUnlockProof(gate);

  // Silent tab refresh using an existing proof never consumes an extra open.
  if (params.unlockProof && safeEqual(params.unlockProof.trim(), expectedProof)) {
    return { ok: true, unlockProof: expectedProof };
  }

  if (gate.openCount >= gate.maxOpens) {
    return {
      ok: false,
      status: "closed",
      error: `This private key has already been opened ${gate.maxOpens} times.`,
    };
  }

  if (typeof params.specialName === "string") {
    const submittedHash = await sha256Hex(normalizePasscode(params.specialName));
    const expectedHash = await sha256Hex(normalizePasscode(gate.passcode));
    if (safeEqual(submittedHash, expectedHash)) {
      if (params.countFreshOpen) {
        const nextCount = gate.openCount + 1;
        const next: AccessGateAdmin = {
          ...gate,
          openCount: nextCount,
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
      return { ok: true, unlockProof: expectedProof };
    }
  }

  return { ok: false, status: "wrong_name", error: "That's not our Anniversary Day, my love. Try DD/MM/YY in GC." };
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

export async function removeDatePlan(id: string): Promise<boolean> {
  const { error } = await supabaseAdmin.from("date_plans").delete().eq("id", id);
  if (error) console.error("Could not delete date plan", error);
  return !error;
}

export async function loadPhotos(): Promise<PhotoSet> {
  const empty: PhotoSet = { hero: null, gallery: [] };
  const photosTable = supabaseAdmin as unknown as {
    from: (t: string) => {
      select: (cols: string) => {
        order: (col: string, opts: { ascending: boolean }) => Promise<{
          data: Array<{ id: string; slot: string; storage_path: string; caption?: string | null }> | null;
          error: unknown;
        }>;
      };
    };
  };
  const { data: rows, error } = await photosTable
    .from("photos")
    .select("id, slot, storage_path, caption")
    .order("created_at", { ascending: true });
  if (error) {
    console.error("Could not list photos", error);
    return empty;
  }
  if (!rows || rows.length === 0) return empty;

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
    if (row.slot === "hero") hero = { id: row.id, url, caption: String(row.caption ?? "") };
    else gallery.push({ id: row.id, url, caption: String(row.caption ?? "") });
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

export async function updatePhotoCaption(id: string, caption: string): Promise<boolean> {
  const photosTable = supabaseAdmin as unknown as {
    from: (t: string) => {
      update: (vals: { caption: string }) => {
        eq: (col: string, val: string) => Promise<{ error: unknown }>;
      };
    };
  };
  const { error } = await photosTable.from("photos").update({ caption: caption.trim().slice(0, 180) }).eq("id", id);
  if (error) console.error("Could not update photo caption", error);
  return !error;
}

function cleanOptions(raw: unknown, fallback: PlannerOption[]): PlannerOption[] {
  if (!Array.isArray(raw)) return fallback;
  const items = raw
    .map((entry) => {
      if (!entry || typeof entry !== "object") return null;
      const obj = entry as Record<string, unknown>;
      const label = typeof obj["label"] === "string" ? obj["label"].trim().slice(0, 80) : "";
      const hint = typeof obj["hint"] === "string" ? obj["hint"].trim().slice(0, 120) : "";
      return label ? { label, hint } : null;
    })
    .filter((entry): entry is PlannerOption => entry !== null)
    .slice(0, 10);
  return items.length > 0 ? items : fallback;
}

export async function loadPlannerOptions(): Promise<PlannerOptions> {
  const { data, error } = await settingsTable().select("key, value").eq("key", PLANNER_OPTIONS_KEY).maybeSingle();
  if (error || !data || !data.value || typeof data.value !== "object") return DEFAULT_PLANNER_OPTIONS;
  const val = data.value as Record<string, unknown>;
  return {
    places: cleanOptions(val["places"], DEFAULT_PLANNER_OPTIONS.places),
    foods: cleanOptions(val["foods"], DEFAULT_PLANNER_OPTIONS.foods),
  };
}

export async function savePlannerOptions(options: PlannerOptions): Promise<boolean> {
  const clean: PlannerOptions = {
    places: cleanOptions(options.places, DEFAULT_PLANNER_OPTIONS.places),
    foods: cleanOptions(options.foods, DEFAULT_PLANNER_OPTIONS.foods),
  };
  const { error } = await settingsTable().upsert(
    {
      key: PLANNER_OPTIONS_KEY,
      value: clean as unknown as Record<string, unknown>,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "key" },
  );
  if (error) console.error("Could not save planner options", error);
  return !error;
}
