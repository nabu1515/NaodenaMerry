import type { SupabaseClient } from "@supabase/supabase-js";

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Database } from "@/integrations/supabase/types";
import type { Photo, PhotoSet } from "@/lib/anniversary";

const BUCKET = "photos";

/** Checked with the caller's own client, never the admin one. */
export async function isAdmin(supabase: SupabaseClient<Database>, userId: string): Promise<boolean> {
  const { data, error } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  return !error && data === true;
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

  const { data: signed, error: signError } = await supabaseAdmin.storage.from(BUCKET).createSignedUrls(
    rows.map((row) => row.storage_path),
    60 * 60 * 24,
  );
  if (signError) {
    console.error("Could not sign photo links", signError);
    return empty;
  }
  // The server may reach storage on an internal address; the browser needs the public one.
  const publicBase = String(import.meta.env["VITE_SUPABASE_URL"] ?? "").replace(/\/+$/, "");
  const urlByPath = new Map<string, string>();
  for (const item of signed) {
    if (!item.path || !item.signedUrl) continue;
    const parsed = new URL(item.signedUrl);
    urlByPath.set(item.path, publicBase ? publicBase + parsed.pathname + parsed.search : item.signedUrl);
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
  await supabaseAdmin.storage.from(BUCKET).remove(rows.map((row) => row.storage_path));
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
    .from(BUCKET)
    .upload(path, file, { contentType: file.type, upsert: false });
  if (uploadError) {
    console.error("Photo upload failed", uploadError);
    return "The photo could not be saved. Please try again.";
  }
  const { error } = await supabaseAdmin.from("photos").insert({ slot, storage_path: path });
  if (error) {
    console.error("Photo row failed", error);
    await supabaseAdmin.storage.from(BUCKET).remove([path]);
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
