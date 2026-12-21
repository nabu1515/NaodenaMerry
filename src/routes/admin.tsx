import type { Session } from "@supabase/supabase-js";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { format, parseISO } from "date-fns";
import {
  Eye,
  EyeOff,
  ImagePlus,
  Lock,
  LockOpen,
  LogOut,
  Music,
  Plus,
  RefreshCw,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";

import { HeartQrCard } from "@/components/anniversary/HeartQrCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getAdminAuthClient, hasAdminAuthConfig } from "@/lib/admin-auth";
import {
  DEFAULT_MAX_OPENS,
  HER_NAME,
  MAX_GALLERY_PHOTOS,
  MAX_MUSIC_SIZE_BYTES,
  canAddGalleryPhoto,
  type Photo,
  type PlannerOption,
} from "@/lib/anniversary";
import {
  deleteMusic,
  deletePhoto,
  deletePlan,
  getAdminData,
  regenerateQrLink,
  savePhotoCaption,
  updateAccessGate,
  updatePlannerOptions,
  updateReasons,
  updateSecretNote,
  uploadMusic,
  uploadPhoto,
} from "@/lib/anniversary.functions";
import { resizeImage } from "@/lib/resize-image";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Owner page — Our Anniversary" },
      { name: "description", content: "Private page for the owner of this anniversary surprise." },
      { property: "og:title", content: "Owner page — Our Anniversary" },
      { property: "og:description", content: "Private page for the owner of this anniversary surprise." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow, noarchive" },
    ],
  }),
  component: AdminPage,
});

function Shell({ children }: { children: ReactNode }) {
  return (
    <main className="bg-velvet min-h-svh px-5 py-10 sm:px-8">
      <div className="mx-auto max-w-4xl">{children}</div>
    </main>
  );
}

function Panel({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="rounded-3xl border border-border bg-card/70 p-5 shadow-luxe backdrop-blur-sm sm:p-8">
      <h2 className="font-display text-3xl text-foreground">{title}</h2>
      {hint && <p className="mt-1 text-sm text-muted-foreground">{hint}</p>}
      <div className="mt-6">{children}</div>
    </section>
  );
}

function AdminPage() {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [configMissing, setConfigMissing] = useState(false);

  useEffect(() => {
    if (!hasAdminAuthConfig()) {
      setConfigMissing(true);
      setCheckingSession(false);
      return;
    }

    const authClient = getAdminAuthClient();
    let active = true;

    authClient.auth
      .getSession()
      .then(({ data }) => {
        if (active) setSession(data.session ?? null);
      })
      .finally(() => {
        if (active) setCheckingSession(false);
      });

    const { data: listener } = authClient.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession ?? null);
      if (!nextSession) {
        queryClient.removeQueries({ queryKey: ["admin"] });
      }
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [queryClient]);

  const handleSignOut = async () => {
    try {
      await getAdminAuthClient().auth.signOut();
    } finally {
      setSession(null);
      queryClient.removeQueries({ queryKey: ["admin"] });
    }
  };

  if (checkingSession) {
    return (
      <Shell>
        <div className="mx-auto mt-16 max-w-md rounded-3xl border border-border bg-card/70 p-8 text-center shadow-luxe">
          <Lock className="mx-auto size-8 text-primary" />
          <h1 className="mt-4 font-display text-4xl text-foreground">Owner only</h1>
          <p className="mt-2 text-muted-foreground">Checking your session…</p>
        </div>
      </Shell>
    );
  }

  if (configMissing) {
    return (
      <Shell>
        <div className="mx-auto mt-16 max-w-md rounded-3xl border border-border bg-card/70 p-8 text-center shadow-luxe">
          <Lock className="mx-auto size-8 text-primary" />
          <h1 className="mt-4 font-display text-4xl text-foreground">Setup needed</h1>
          <p role="alert" className="mt-2 text-sm text-muted-foreground">
            Supabase environment variables (<code>VITE_SUPABASE_URL</code> and{" "}
            <code>VITE_SUPABASE_PUBLISHABLE_KEY</code>) are not configured yet.
          </p>
        </div>
      </Shell>
    );
  }

  if (!session) {
    return (
      <Shell>
        <SignInCard />
      </Shell>
    );
  }

  return (
    <Shell>
      <Dashboard
        userId={session.user.id}
        userEmail={session.user.email ?? ""}
        onSignOut={handleSignOut}
      />
    </Shell>
  );
}

function SignInCard() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const { error: signInError } = await getAdminAuthClient().auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (signInError) {
        setError(signInError.message || "Invalid email or password.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-in failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto mt-16 max-w-md rounded-3xl border border-border bg-card/70 p-8 shadow-luxe backdrop-blur-sm">
      <div className="text-center">
        <Lock className="mx-auto size-8 text-primary" />
        <h1 className="mt-4 font-display text-4xl text-foreground">Owner only</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Sign in with your admin email and password to see the QR code and her choices.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="admin-email">Email</Label>
          <Input
            id="admin-email"
            type="email"
            autoComplete="email"
            required
            placeholder="you@example.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            disabled={submitting}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="admin-password">Password</Label>
          <div className="relative">
            <Input
              id="admin-password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              placeholder="••••••••"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              disabled={submitting}
              className="pr-10"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-xl border border-destructive/50 bg-destructive/10 p-3 text-sm text-foreground"
          >
            {error}
          </p>
        )}

        <Button type="submit" className="w-full rounded-full" disabled={submitting}>
          {submitting ? "Signing in…" : "Sign in"}
        </Button>
      </form>
    </div>
  );
}

function Dashboard({
  userId,
  userEmail,
  onSignOut,
}: {
  userId: string;
  userEmail: string;
  onSignOut: () => void;
}) {
  const queryClient = useQueryClient();
  const load = useServerFn(getAdminData);
  const upload = useServerFn(uploadPhoto);
  const remove = useServerFn(deletePhoto);
  const removePlan = useServerFn(deletePlan);
  const saveTrack = useServerFn(uploadMusic);
  const removeTrack = useServerFn(deleteMusic);
  const saveNote = useServerFn(updateSecretNote);
  const saveReasonsList = useServerFn(updateReasons);
  const saveOptions = useServerFn(updatePlannerOptions);
  const saveCaption = useServerFn(savePhotoCaption);
  const saveGate = useServerFn(updateAccessGate);
  const rotateQr = useServerFn(regenerateQrLink);

  const heroInput = useRef<HTMLInputElement>(null);
  const galleryInput = useRef<HTMLInputElement>(null);
  const musicInput = useRef<HTMLInputElement>(null);

  const [songTitle, setSongTitle] = useState("");
  const [noteTitle, setNoteTitle] = useState("");
  const [noteMessage, setNoteMessage] = useState("");
  const [noteSignature, setNoteSignature] = useState("");
  const [reasonsList, setReasonsList] = useState<string[]>([]);
  const [placeOptions, setPlaceOptions] = useState<PlannerOption[]>([]);
  const [foodOptions, setFoodOptions] = useState<PlannerOption[]>([]);
  const [captionDrafts, setCaptionDrafts] = useState<Record<string, string>>({});
  const [gateOpen, setGateOpen] = useState(true);
  const [gateRequireQr, setGateRequireQr] = useState(true);
  const [gatePasscode, setGatePasscode] = useState("");
  const [gatePrompt, setGatePrompt] = useState("");
  const [gateMaxOpens, setGateMaxOpens] = useState(DEFAULT_MAX_OPENS);
  const [showPasscode, setShowPasscode] = useState(false);
  const [synced, setSynced] = useState(false);

  const admin = useQuery({
    queryKey: ["admin", userId],
    queryFn: () => load(),
    retry: 1,
  });

  useEffect(() => {
    if (admin.data?.isAdmin && !synced) {
      setNoteTitle(admin.data.secretNote.title);
      setNoteMessage(admin.data.secretNote.message);
      setNoteSignature(admin.data.secretNote.signature);
      setReasonsList(admin.data.reasons);
      setPlaceOptions(admin.data.plannerOptions.places);
      setFoodOptions(admin.data.plannerOptions.foods);
      const drafts: Record<string, string> = {};
      if (admin.data.photos.hero) drafts[admin.data.photos.hero.id] = admin.data.photos.hero.caption ?? "";
      for (const p of admin.data.photos.gallery) drafts[p.id] = p.caption ?? "";
      setCaptionDrafts(drafts);
      setSongTitle(admin.data.music?.title ?? "");
      if (admin.data.accessGate) {
        setGateOpen(admin.data.accessGate.isOpen);
        setGateRequireQr(admin.data.accessGate.requireQr);
        setGatePasscode(admin.data.accessGate.passcode);
        setGatePrompt(admin.data.accessGate.promptText);
        setGateMaxOpens(admin.data.accessGate.maxOpens);
      }
      setSynced(true);
    }
  }, [admin.data, synced]);

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ["admin", userId] });
  };

  const uploadMutation = useMutation({
    mutationFn: async ({ slot, files }: { slot: "hero" | "gallery"; files: File[] }) => {
      for (const file of files) {
        const form = new FormData();
        form.set("slot", slot);
        form.set("file", await resizeImage(file));
        const result = await upload({ data: form });
        if (!result.ok) throw new Error(result.error);
      }
    },
    onSuccess: () => toast.success("Saved."),
    onError: (error) => toast.error(error instanceof Error ? error.message : "The photo could not be saved."),
    onSettled: refresh,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => remove({ data: { id } }),
    onError: () => toast.error("The photo could not be removed."),
    onSettled: refresh,
  });

  const deletePlanMutation = useMutation({
    mutationFn: (id: string) => removePlan({ data: { id } }),
    onSuccess: (res) => {
      if (res.ok) toast.success("Choice deleted.");
      else toast.error("Could not delete choice.");
    },
    onError: () => toast.error("Could not delete choice."),
    onSettled: refresh,
  });

  const musicUploadMutation = useMutation({
    mutationFn: async (file: File) => {
      if (file.size > MAX_MUSIC_SIZE_BYTES) {
        throw new Error("Please pick an audio file under 15 MB.");
      }
      const form = new FormData();
      form.set("file", file);
      form.set("title", songTitle.trim());
      const result = await saveTrack({ data: form });
      if (!result.ok) throw new Error(result.error);
    },
    onSuccess: () => toast.success("Background song saved!"),
    onError: (error) => toast.error(error instanceof Error ? error.message : "The song could not be uploaded."),
    onSettled: refresh,
  });

  const musicDeleteMutation = useMutation({
    mutationFn: () => removeTrack(),
    onSuccess: () => {
      setSongTitle("");
      toast.success("Background song removed.");
    },
    onError: () => toast.error("The song could not be removed."),
    onSettled: refresh,
  });

  const noteSaveMutation = useMutation({
    mutationFn: () =>
      saveNote({
        data: {
          title: noteTitle.trim(),
          message: noteMessage.trim(),
          signature: noteSignature.trim(),
        },
      }),
    onSuccess: (res) => {
      if (res.ok) toast.success("Secret envelope note saved!");
      else toast.error("Could not save the secret note.");
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not save the secret note."),
    onSettled: refresh,
  });

  const gateSaveMutation = useMutation({
    mutationFn: (overrides?: { isOpen?: boolean; resetOpenCount?: boolean }) =>
      saveGate({
        data: {
          isOpen: overrides?.isOpen ?? gateOpen,
          requireQr: gateRequireQr,
          passcode: gatePasscode.trim(),
          promptText: gatePrompt.trim(),
          maxOpens: Math.min(20, Math.max(1, Number(gateMaxOpens) || DEFAULT_MAX_OPENS)),
          resetOpenCount: overrides?.resetOpenCount,
        },
      }),
    onSuccess: (res) => {
      if (res.ok && res.accessGate) {
        setGateOpen(res.accessGate.isOpen);
        setGateRequireQr(res.accessGate.requireQr);
        setGatePasscode(res.accessGate.passcode);
        setGatePrompt(res.accessGate.promptText);
        setGateMaxOpens(res.accessGate.maxOpens);
        toast.success(res.accessGate.isOpen ? "Saved — site is OPEN for her!" : "Saved — site is SEALED.");
      } else {
        toast.error("Could not update access settings.");
      }
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not update access settings."),
    onSettled: refresh,
  });

  const optionsSaveMutation = useMutation({
    mutationFn: () =>
      saveOptions({
        data: {
          places: placeOptions
            .map((p) => ({ label: p.label.trim(), hint: p.hint.trim() }))
            .filter((p) => p.label.length > 0),
          foods: foodOptions
            .map((f) => ({ label: f.label.trim(), hint: f.hint.trim() }))
            .filter((f) => f.label.length > 0),
        },
      }),
    onSuccess: (res) => {
      if (res.ok) toast.success("Date places & food options saved!");
      else toast.error("Could not save options.");
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not save options."),
    onSettled: refresh,
  });

  const captionSaveMutation = useMutation({
    mutationFn: ({ id, caption }: { id: string; caption: string }) => saveCaption({ data: { id, caption } }),
    onSuccess: (res) => {
      if (res.ok) toast.success("Photo description saved!");
      else toast.error("Could not save photo description.");
    },
    onError: () => toast.error("Could not save photo description."),
    onSettled: refresh,
  });

  const rotateQrMutation = useMutation({
    mutationFn: () => rotateQr(),
    onSuccess: (res) => {
      if (res.ok) toast.success("New private QR link generated! Print/share the new QR code.");
      else toast.error("Could not regenerate QR link.");
    },
    onError: () => toast.error("Could not regenerate QR link."),
    onSettled: refresh,
  });

  const reasonsSaveMutation = useMutation({
    mutationFn: () =>
      saveReasonsList({
        data: reasonsList.map((item) => item.trim()).filter((item) => item.length > 0),
      }),
    onSuccess: (res) => {
      if (res.ok) toast.success("Reasons saved!");
      else toast.error("Could not save reasons.");
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not save reasons."),
    onSettled: refresh,
  });

  const header = (
    <div className="mb-8 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4">
      <div className="min-w-0">
        <p className="eyebrow">Private</p>
        <h1 className="truncate font-display text-4xl text-foreground sm:text-5xl">Your owner page</h1>
      </div>
      <Link to="/" className="shrink-0 text-sm text-primary underline-offset-4 hover:underline">
        Preview lock screen
      </Link>
    </div>
  );

  const signOutBar = (
    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-sm text-muted-foreground">
      <span className="truncate">Signed in as {userEmail}</span>
      <Button variant="outline" size="sm" className="rounded-full" onClick={onSignOut}>
        <LogOut /> Sign out
      </Button>
    </div>
  );

  if (admin.isPending) {
    return (
      <>
        {header}
        <p className="text-muted-foreground">Loading…</p>
      </>
    );
  }
  if (admin.isError) {
    return (
      <>
        {header}
        <div role="alert" className="rounded-2xl border border-destructive/50 bg-card/70 p-5 text-foreground">
          <p className="font-medium">This page could not load.</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {admin.error instanceof Error ? admin.error.message : "Please refresh and try again."}
          </p>
        </div>
        <div className="mt-4">{signOutBar}</div>
      </>
    );
  }
  if (!admin.data.isAdmin) {
    return (
      <div className="mx-auto mt-16 max-w-md rounded-3xl border border-border bg-card/70 p-8 text-center shadow-luxe">
        <Lock className="mx-auto size-8 text-primary" />
        <h1 className="mt-4 font-display text-4xl text-foreground">This page is private</h1>
        <p className="mt-2 text-muted-foreground">
          Only the owner account can open this page. ({userEmail} is not authorized.)
        </p>
        <div className="mt-6 flex justify-center">
          <Button variant="outline" className="rounded-full" onClick={onSignOut}>
            <LogOut /> Sign out
          </Button>
        </div>
      </div>
    );
  }

  const { plans, photos, music, accessGate } = admin.data;
  const galleryFull = !canAddGalleryPhoto(photos.gallery.length);
  const pickFiles = (slot: "hero" | "gallery", list: FileList | null) => {
    const room = slot === "hero" ? 1 : MAX_GALLERY_PHOTOS - photos.gallery.length;
    const files = Array.from(list ?? []).slice(0, Math.max(room, 0));
    if (files.length > 0) uploadMutation.mutate({ slot, files });
  };

  return (
    <div className="space-y-6">
      {header}

      {accessGate && (
        <Panel
          title="Private access & lock"
          hint="Only the heart QR code opens the special-name lock screen. After she submits her choices, the site seals automatically until you reopen it here."
        >
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-background/40 p-4">
              <div className="flex items-center gap-3">
                <span
                  className={`flex size-10 shrink-0 items-center justify-center rounded-full ${
                    accessGate.isOpen ? "bg-emerald-500/20 text-emerald-300" : "bg-rose/20 text-rose"
                  }`}
                >
                  {accessGate.isOpen ? <LockOpen className="size-5" /> : <Lock className="size-5" />}
                </span>
                <div>
                  <p className="font-display text-xl text-foreground">
                    {accessGate.isOpen && accessGate.openCount < accessGate.maxOpens
                      ? "Site is OPEN for her QR code"
                      : accessGate.closedReason === "responded"
                        ? "SEALED after she responded"
                        : accessGate.openCount >= accessGate.maxOpens
                          ? `Key limit reached (${accessGate.openCount}/${accessGate.maxOpens} opens)`
                          : "Site is CLOSED"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Opens used: {accessGate.openCount} of {accessGate.maxOpens}
                    {accessGate.closedAt && !accessGate.isOpen
                      ? ` · Sealed ${format(parseISO(accessGate.closedAt), "d MMM yyyy, h:mm a")}`
                      : ""}
                  </p>
                </div>
              </div>

              <Button
                variant={accessGate.isOpen ? "outline" : "default"}
                className="rounded-full"
                disabled={gateSaveMutation.isPending}
                onClick={() => gateSaveMutation.mutate({ isOpen: !accessGate.isOpen })}
              >
                {accessGate.isOpen ? (
                  <>
                    <Lock /> Close &amp; seal now
                  </>
                ) : (
                  <>
                    <LockOpen /> Reopen site
                  </>
                )}
              </Button>
            </div>

            <form
              className="space-y-4"
              onSubmit={(event) => {
                event.preventDefault();
                gateSaveMutation.mutate(undefined);
              }}
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="gate-passcode">Our Anniversary Day passcode (DD/MM/YY in GC)</Label>
                  <div className="relative">
                    <Input
                      id="gate-passcode"
                      type={showPasscode ? "text" : "password"}
                      required
                      maxLength={80}
                      value={gatePasscode}
                      onChange={(event) => setGatePasscode(event.target.value)}
                      className="pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPasscode((prev) => !prev)}
                      aria-label={showPasscode ? "Hide special name" : "Show special name"}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      {showPasscode ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </button>
                  </div>
                  <p className="text-xs text-muted-foreground">Format: DD/MM/YY in GC (e.g. 06/01/27). Extra spaces are ignored.</p>
                </div>

                <div className="flex items-end">
                  <label className="flex w-full cursor-pointer items-center gap-3 rounded-xl border border-border bg-background/40 px-4 py-3 text-sm">
                    <input
                      type="checkbox"
                      checked={gateRequireQr}
                      onChange={(event) => setGateRequireQr(event.target.checked)}
                      className="size-4 accent-primary"
                    />
                    <span className="flex items-center gap-1.5 text-foreground">
                      <ShieldCheck className="size-4 text-primary" /> Require private QR link
                    </span>
                  </label>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="gate-prompt">Lock screen hint message</Label>
                <Input
                  id="gate-prompt"
                  required
                  maxLength={200}
                  value={gatePrompt}
                  onChange={(event) => setGatePrompt(event.target.value)}
                />
              </div>

              <div className="flex flex-wrap items-end gap-3">
                <div className="w-36 space-y-1.5">
                  <Label htmlFor="gate-max-opens">Max opens per key</Label>
                  <Input
                    id="gate-max-opens"
                    type="number"
                    min={1}
                    max={20}
                    value={gateMaxOpens}
                    onChange={(event) => setGateMaxOpens(Number(event.target.value))}
                  />
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="rounded-full"
                  disabled={gateSaveMutation.isPending || accessGate.openCount === 0}
                  onClick={() => gateSaveMutation.mutate({ isOpen: true, resetOpenCount: true })}
                >
                  <RefreshCw className="size-3.5" /> Reset open count
                </Button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button type="submit" className="rounded-full" disabled={gateSaveMutation.isPending}>
                  <Save /> {gateSaveMutation.isPending ? "Saving…" : "Save access settings"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="rounded-full"
                  disabled={rotateQrMutation.isPending}
                  onClick={() => rotateQrMutation.mutate()}
                >
                  <RefreshCw /> {rotateQrMutation.isPending ? "Rotating…" : "Generate new QR link"}
                </Button>
              </div>
            </form>
          </div>
        </Panel>
      )}

      <Panel
        title="Heart QR code"
        hint={`Only you can see and copy this. ${HER_NAME} scans this exact code to reach her locked surprise.`}
      >
        <HeartQrCard inviteToken={accessGate?.inviteToken} />
      </Panel>

      <Panel
        title="Background music"
        hint="Plays softly in the background on her page (MP3, M4A, WAV, OGG, AAC or WebM, up to 15 MB)."
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="song-title">Song title (optional)</Label>
            <Input
              id="song-title"
              placeholder="e.g. Our Song"
              maxLength={80}
              value={songTitle}
              onChange={(event) => setSongTitle(event.target.value)}
            />
          </div>

          {music && (
            <div className="rounded-2xl border border-primary/35 bg-accent/25 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <Music className="size-4 shrink-0 text-primary" />
                  <div className="min-w-0">
                    <p className="truncate font-display text-xl text-foreground">{music.title}</p>
                    <p className="truncate text-xs text-muted-foreground">{music.fileName}</p>
                  </div>
                </div>
                <Button
                  variant="destructive"
                  size="sm"
                  className="rounded-full"
                  disabled={musicDeleteMutation.isPending}
                  onClick={() => musicDeleteMutation.mutate()}
                >
                  <Trash2 /> Remove
                </Button>
              </div>
              <audio controls src={music.url} className="mt-3 h-10 w-full" />
            </div>
          )}

          <input
            ref={musicInput}
            type="file"
            accept="audio/*,.mp3,.m4a,.wav,.ogg,.aac,.webm"
            className="hidden"
            aria-label="Choose background song"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) musicUploadMutation.mutate(file);
              event.target.value = "";
            }}
          />
          <Button
            className="rounded-full"
            disabled={musicUploadMutation.isPending}
            onClick={() => musicInput.current?.click()}
          >
            <Upload />{" "}
            {musicUploadMutation.isPending ? "Uploading song…" : music ? "Replace song" : "Upload background song"}
          </Button>
        </div>
      </Panel>

      <Panel
        title="Secret envelope note"
        hint="Hidden inside the wax-sealed envelope under your letter — she taps the golden heart seal to open it."
      >
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            noteSaveMutation.mutate();
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="note-title">Envelope title</Label>
            <Input
              id="note-title"
              required
              maxLength={100}
              value={noteTitle}
              onChange={(event) => setNoteTitle(event.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="note-message">Secret message</Label>
            <textarea
              id="note-message"
              required
              rows={4}
              maxLength={1000}
              value={noteMessage}
              onChange={(event) => setNoteMessage(event.target.value)}
              className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm text-foreground shadow-xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="note-signature">Signature</Label>
            <Input
              id="note-signature"
              maxLength={80}
              placeholder="All my love, always"
              value={noteSignature}
              onChange={(event) => setNoteSignature(event.target.value)}
            />
          </div>

          <Button type="submit" className="rounded-full" disabled={noteSaveMutation.isPending}>
            <Save /> {noteSaveMutation.isPending ? "Saving…" : "Save secret note"}
          </Button>
        </form>
      </Panel>

      <Panel
        title={`Tap-to-reveal reasons (${reasonsList.length} of 12)`}
        hint="Edit any of the heart cards she taps to reveal, or add/remove cards anytime."
      >
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            reasonsSaveMutation.mutate();
          }}
        >
          {reasonsList.map((item, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <span className="w-7 shrink-0 text-center font-display text-lg text-primary">
                {String(idx + 1).padStart(2, "0")}
              </span>
              <Input
                required
                maxLength={240}
                placeholder={`Reason ${idx + 1}`}
                value={item}
                onChange={(event) => {
                  const value = event.target.value;
                  setReasonsList((prev) => prev.map((r, i) => (i === idx ? value : r)));
                }}
              />
              {reasonsList.length > 1 && (
                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  aria-label={`Remove reason ${idx + 1}`}
                  onClick={() => setReasonsList((prev) => prev.filter((_, i) => i !== idx))}
                >
                  <Trash2 className="size-4 text-muted-foreground hover:text-destructive" />
                </Button>
              )}
            </div>
          ))}
          <div className="flex flex-wrap items-center gap-2 pt-2">
            <Button type="submit" className="rounded-full" disabled={reasonsSaveMutation.isPending}>
              <Save /> {reasonsSaveMutation.isPending ? "Saving…" : "Save reasons"}
            </Button>
            {reasonsList.length < 12 && (
              <Button
                type="button"
                variant="outline"
                className="rounded-full"
                onClick={() => setReasonsList((prev) => [...prev, ""])}
              >
                <Plus /> Add reason
              </Button>
            )}
          </div>
        </form>
      </Panel>

      <Panel
        title="Date places & food options"
        hint="Customize the places and food types she can choose from in 'Design our night' (up to 10 each)."
      >
        <form
          className="space-y-6"
          onSubmit={(event) => {
            event.preventDefault();
            optionsSaveMutation.mutate();
          }}
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-2xl text-foreground">Places ({placeOptions.length}/10)</h3>
              {placeOptions.length < 10 && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="rounded-full"
                  onClick={() => setPlaceOptions((prev) => [...prev, { label: "", hint: "" }])}
                >
                  <Plus /> Add place
                </Button>
              )}
            </div>
            {placeOptions.map((item, idx) => (
              <div key={idx} className="grid gap-2 rounded-xl border border-border bg-background/30 p-3 sm:grid-cols-[1fr_1fr_auto]">
                <Input
                  required
                  maxLength={80}
                  placeholder="Place name"
                  value={item.label}
                  onChange={(event) => {
                    const value = event.target.value;
                    setPlaceOptions((prev) => prev.map((p, i) => (i === idx ? { ...p, label: value } : p)));
                  }}
                />
                <Input
                  maxLength={120}
                  placeholder="Short hint (optional)"
                  value={item.hint}
                  onChange={(event) => {
                    const value = event.target.value;
                    setPlaceOptions((prev) => prev.map((p, i) => (i === idx ? { ...p, hint: value } : p)));
                  }}
                />
                {placeOptions.length > 1 && (
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    aria-label={`Remove place ${idx + 1}`}
                    onClick={() => setPlaceOptions((prev) => prev.filter((_, i) => i !== idx))}
                  >
                    <Trash2 className="size-4 text-muted-foreground hover:text-destructive" />
                  </Button>
                )}
              </div>
            ))}
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-2xl text-foreground">Food types ({foodOptions.length}/10)</h3>
              {foodOptions.length < 10 && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="rounded-full"
                  onClick={() => setFoodOptions((prev) => [...prev, { label: "", hint: "" }])}
                >
                  <Plus /> Add food
                </Button>
              )}
            </div>
            {foodOptions.map((item, idx) => (
              <div key={idx} className="grid gap-2 rounded-xl border border-border bg-background/30 p-3 sm:grid-cols-[1fr_1fr_auto]">
                <Input
                  required
                  maxLength={80}
                  placeholder="Food name"
                  value={item.label}
                  onChange={(event) => {
                    const value = event.target.value;
                    setFoodOptions((prev) => prev.map((f, i) => (i === idx ? { ...f, label: value } : f)));
                  }}
                />
                <Input
                  maxLength={120}
                  placeholder="Short hint (optional)"
                  value={item.hint}
                  onChange={(event) => {
                    const value = event.target.value;
                    setFoodOptions((prev) => prev.map((f, i) => (i === idx ? { ...f, hint: value } : f)));
                  }}
                />
                {foodOptions.length > 1 && (
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    aria-label={`Remove food ${idx + 1}`}
                    onClick={() => setFoodOptions((prev) => prev.filter((_, i) => i !== idx))}
                  >
                    <Trash2 className="size-4 text-muted-foreground hover:text-destructive" />
                  </Button>
                )}
              </div>
            ))}
          </div>

          <Button type="submit" className="rounded-full" disabled={optionsSaveMutation.isPending}>
            <Save /> {optionsSaveMutation.isPending ? "Saving…" : "Save places & food"}
          </Button>
        </form>
      </Panel>

      <Panel title="Her choices" hint="The newest answer is first.">
        {plans.length === 0 ? (
          <p className="text-muted-foreground">She hasn&apos;t chosen yet. Her answer appears here once she does.</p>
        ) : (
          <ul className="space-y-3">
            {plans.map((plan, i) => (
              <li
                key={plan.id}
                className={`rounded-2xl border p-4 ${i === 0 ? "border-primary/60 bg-accent/30" : "border-border"}`}
              >
                <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
                  {[
                    ["Date", format(parseISO(plan.planDate), "EEEE, d MMMM yyyy")],
                    ["Time", plan.planTime],
                    ["Place", plan.place],
                    ["Food", plan.food],
                  ].map(([label, value]) => (
                    <div key={label} className="min-w-0">
                      <dt className="eyebrow">{label}</dt>
                      <dd className="font-display text-xl text-foreground">{value}</dd>
                    </div>
                  ))}
                </dl>
                {plan.note !== "" && <p className="mt-3 italic text-foreground/90">“{plan.note}”</p>}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-muted-foreground">
                    Sent {format(parseISO(plan.createdAt), "d MMM yyyy, h:mm a")}
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    className="rounded-full"
                    disabled={deletePlanMutation.isPending}
                    onClick={() => deletePlanMutation.mutate(plan.id)}
                  >
                    <Trash2 className="size-3.5" /> Delete
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel title="Opening picture" hint="The full-screen picture behind her name. One photo; a new one replaces it.">
        <div className="flex flex-wrap items-center gap-4">
          {photos.hero ? (
            <div className="w-36">
              <PhotoTile photo={photos.hero} label="opening picture" onRemove={(id) => deleteMutation.mutate(id)} />
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Using the candlelit table picture for now.</p>
          )}
          <input
            ref={heroInput}
            type="file"
            accept="image/*"
            className="hidden"
            aria-label="Choose opening picture"
            onChange={(event) => {
              pickFiles("hero", event.target.files);
              event.target.value = "";
            }}
          />
          <Button
            variant="outline"
            className="rounded-full"
            disabled={uploadMutation.isPending}
            onClick={() => heroInput.current?.click()}
          >
            <ImagePlus /> {photos.hero ? "Replace picture" : "Add your picture"}
          </Button>
        </div>
      </Panel>

      <Panel
        title={`Gallery photos (${photos.gallery.length} of ${MAX_GALLERY_PHOTOS})`}
        hint="Up to 10 photos for the memories section. Shows 2 per row on phone."
      >
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
          {photos.gallery.map((photo, i) => (
            <div key={photo.id} className="space-y-1.5">
              <PhotoTile
                photo={photo}
                label={`gallery photo ${i + 1}`}
                onRemove={(id) => deleteMutation.mutate(id)}
              />
              <div className="flex items-center gap-1">
                <Input
                  maxLength={180}
                  placeholder="Short note…"
                  aria-label={`Description for gallery photo ${i + 1}`}
                  value={captionDrafts[photo.id] ?? photo.caption ?? ""}
                  onChange={(event) => {
                    const value = event.target.value;
                    setCaptionDrafts((prev) => ({ ...prev, [photo.id]: value }));
                  }}
                  className="h-8 px-2 text-xs"
                />
                <Button
                  type="button"
                  size="icon-sm"
                  variant="outline"
                  aria-label={`Save description for gallery photo ${i + 1}`}
                  disabled={captionSaveMutation.isPending}
                  onClick={() =>
                    captionSaveMutation.mutate({
                      id: photo.id,
                      caption: captionDrafts[photo.id] ?? photo.caption ?? "",
                    })
                  }
                >
                  <Save className="size-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
        <input
          ref={galleryInput}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          aria-label="Choose gallery photos"
          onChange={(event) => {
            pickFiles("gallery", event.target.files);
            event.target.value = "";
          }}
        />
        <Button
          className="mt-5 rounded-full"
          disabled={galleryFull || uploadMutation.isPending}
          onClick={() => galleryInput.current?.click()}
        >
          <ImagePlus /> {uploadMutation.isPending ? "Saving…" : galleryFull ? "Gallery is full" : "Add photos"}
        </Button>
      </Panel>

      {signOutBar}
    </div>
  );
}

function PhotoTile({ photo, label, onRemove }: { photo: Photo; label: string; onRemove: (id: string) => void }) {
  return (
    <div className="relative aspect-square w-full overflow-hidden rounded-xl border border-border">
      <img src={photo.url} alt={label} loading="lazy" className="size-full object-cover" />
      <Button
        size="icon-sm"
        variant="destructive"
        aria-label={`Remove ${label}`}
        className="absolute right-1.5 top-1.5 rounded-full"
        onClick={() => onRemove(photo.id)}
      >
        <Trash2 />
      </Button>
    </div>
  );
}
