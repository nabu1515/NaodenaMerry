import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { format, parseISO } from "date-fns";
import { ImagePlus, Lock, Trash2 } from "lucide-react";
import { useRef, type ReactNode } from "react";
import { toast } from "sonner";

import { HeartQrCard } from "@/components/anniversary/HeartQrCard";
import { Button } from "@/components/ui/button";
import { AccountControls, SignInButtons } from "@/integrations/auth/auth-controls";
import { lovable } from "@/integrations/lovable-client";
import { HER_NAME, MAX_GALLERY_PHOTOS, canAddGalleryPhoto, type Photo } from "@/lib/anniversary";
import { deletePhoto, getAdminData, uploadPhoto } from "@/lib/anniversary.functions";
import { resizeImage } from "@/lib/resize-image";

type AdminSearch = { error?: string; error_description?: string };

export const Route = createFileRoute("/admin")({
  validateSearch: (search: Record<string, unknown>): AdminSearch => {
    const error = search["error"];
    const description = search["error_description"];
    return {
      ...(typeof error === "string" ? { error } : {}),
      ...(typeof description === "string" ? { error_description: description } : {}),
    };
  },
  head: () => ({
    meta: [
      { title: "Owner page — Our Anniversary" },
      { name: "description", content: "Private page for the owner of this anniversary surprise." },
      { property: "og:title", content: "Owner page — Our Anniversary" },
      { property: "og:description", content: "Private page for the owner of this anniversary surprise." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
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
  const search = Route.useSearch();
  const { data: session, isPending } = lovable.auth.useSession();

  if (!session) {
    return (
      <Shell>
        <div className="mx-auto mt-16 max-w-md rounded-3xl border border-border bg-card/70 p-8 text-center shadow-luxe">
          <Lock className="mx-auto size-8 text-primary" />
          <h1 className="mt-4 font-display text-4xl text-foreground">Owner only</h1>
          <p className="mt-2 text-muted-foreground">
            {isPending ? "Checking who you are…" : "Sign in to see the QR code and her choices."}
          </p>
          {search.error && (
            <p role="alert" className="mt-4 rounded-xl border border-destructive/50 p-3 text-sm text-foreground">
              Sign-in did not complete. {search.error_description ?? "Please try again."}
            </p>
          )}
          {!isPending && (
            <SignInButtons
              locale="en"
              callbackURL="/admin"
              errorCallbackURL="/admin"
              showSignUp={false}
              className="mt-6 flex flex-wrap items-center justify-center gap-2"
            />
          )}
        </div>
      </Shell>
    );
  }

  return (
    <Shell>
      <Dashboard />
    </Shell>
  );
}

function Dashboard() {
  const queryClient = useQueryClient();
  const load = useServerFn(getAdminData);
  const upload = useServerFn(uploadPhoto);
  const remove = useServerFn(deletePhoto);
  const heroInput = useRef<HTMLInputElement>(null);
  const galleryInput = useRef<HTMLInputElement>(null);

  const admin = useQuery({ queryKey: ["admin"], queryFn: () => load() });

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin"] }),
      queryClient.invalidateQueries({ queryKey: ["photos"] }),
    ]);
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

  const header = (
    <div className="mb-8 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4">
      <div className="min-w-0">
        <p className="eyebrow">Private</p>
        <h1 className="truncate font-display text-4xl text-foreground sm:text-5xl">Your owner page</h1>
      </div>
      <Link to="/" className="shrink-0 text-sm text-primary underline-offset-4 hover:underline">
        See her page
      </Link>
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
        <p role="alert" className="text-foreground">
          This page could not load. Please refresh.
        </p>
        <AccountControls locale="en" className="mt-6 flex flex-wrap items-center gap-2" />
      </>
    );
  }
  if (!admin.data.isAdmin) {
    return (
      <div className="mx-auto mt-16 max-w-md rounded-3xl border border-border bg-card/70 p-8 text-center shadow-luxe">
        <Lock className="mx-auto size-8 text-primary" />
        <h1 className="mt-4 font-display text-4xl text-foreground">This page is private</h1>
        <p className="mt-2 text-muted-foreground">Only the owner of this surprise can open it.</p>
        <AccountControls locale="en" className="mt-6 flex flex-wrap items-center justify-center gap-2" />
      </div>
    );
  }

  const { plans, photos } = admin.data;
  const galleryFull = !canAddGalleryPhoto(photos.gallery.length);
  const pickFiles = (slot: "hero" | "gallery", list: FileList | null) => {
    const room = slot === "hero" ? 1 : MAX_GALLERY_PHOTOS - photos.gallery.length;
    const files = Array.from(list ?? []).slice(0, Math.max(room, 0));
    if (files.length > 0) uploadMutation.mutate({ slot, files });
  };

  return (
    <div className="space-y-6">
      {header}

      <Panel title="Heart QR code" hint={`Only you can see and copy this. ${HER_NAME} never sees it on her page.`}>
        <HeartQrCard />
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
                <p className="mt-3 text-xs text-muted-foreground">
                  Sent {format(parseISO(plan.createdAt), "d MMM yyyy, h:mm a")}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel title="Opening picture" hint="The full-screen picture behind her name. One photo; a new one replaces it.">
        <div className="flex flex-wrap items-center gap-4">
          {photos.hero ? (
            <PhotoTile photo={photos.hero} label="opening picture" onRemove={(id) => deleteMutation.mutate(id)} />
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
        hint="Up to 10 photos for the memories section. The opening picture is not counted."
      >
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
          {photos.gallery.map((photo, i) => (
            <PhotoTile
              key={photo.id}
              photo={photo}
              label={`gallery photo ${i + 1}`}
              onRemove={(id) => deleteMutation.mutate(id)}
            />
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

      <AccountControls locale="en" className="flex flex-wrap items-center gap-2 pt-2" />
    </div>
  );
}

function PhotoTile({ photo, label, onRemove }: { photo: Photo; label: string; onRemove: (id: string) => void }) {
  return (
    <div className="relative aspect-square w-full max-w-32 overflow-hidden rounded-xl border border-border">
      <img src={photo.url} alt={label} loading="lazy" className="size-full object-cover" />
      <Button
        size="icon-sm"
        variant="destructive"
        aria-label={`Remove ${label}`}
        className="absolute right-1 top-1 rounded-full"
        onClick={() => onRemove(photo.id)}
      >
        <Trash2 />
      </Button>
    </div>
  );
}
