import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { format, parseISO } from "date-fns";
import { CalendarHeart, Camera, Clock, Heart, Lock, MapPin, Send, Sparkles, Utensils } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  ANNIVERSARY_ISO,
  DEFAULT_PLANNER_OPTIONS,
  HER_NAME,
  TIME_OPTIONS,
  planSchema,
  type PlanInput,
  type PlannerOptions,
} from "@/lib/anniversary";
import { submitPlan } from "@/lib/anniversary.functions";

const ANNIVERSARY_DAY = parseISO(ANNIVERSARY_ISO);

function Step({ n, icon, title, children }: { n: number; icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <section className="rounded-3xl border border-border bg-card/60 p-5 shadow-luxe backdrop-blur-sm sm:p-8">
      <div className="mb-5 flex items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-primary/40 text-primary">
          {icon}
        </span>
        <div className="min-w-0">
          <p className="eyebrow">Step {n} of 4</p>
          <h3 className="font-display text-2xl text-foreground sm:text-3xl">{title}</h3>
        </div>
      </div>
      {children}
    </section>
  );
}

function Choice({
  selected,
  onSelect,
  label,
  hint,
}: {
  selected: boolean;
  onSelect: () => void;
  label: string;
  hint?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={`cursor-pointer rounded-2xl border px-4 py-3 text-left transition-all focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring ${
        selected
          ? "border-primary bg-accent/60 text-accent-foreground shadow-luxe"
          : "border-border bg-background/40 hover:border-primary/60"
      }`}
    >
      <span className="block font-display text-xl">{label}</span>
      {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
    </button>
  );
}

function wrapCanvasText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

async function renderInvitationCardBlob(plan: PlanInput): Promise<Blob> {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not prepare the card image.");

  // Ensure webfonts are ready if loaded.
  try {
    await document.fonts.ready;
  } catch {
    // fallback fonts still render cleanly
  }

  // Background velvet gradient
  const bg = ctx.createRadialGradient(W / 2, 160, 80, W / 2, H / 2, 980);
  bg.addColorStop(0, "#3b1721");
  bg.addColorStop(0.58, "#1f0d13");
  bg.addColorStop(1, "#12070a");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Outer card frame
  const pad = 74;
  const cw = W - pad * 2;
  const ch = H - pad * 2;
  ctx.fillStyle = "#241016";
  ctx.beginPath();
  ctx.roundRect(pad, pad, cw, ch, 44);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(218, 186, 118, 0.55)";
  ctx.stroke();

  // Champagne-gold header banner
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(pad, pad, cw, 285, [44, 44, 0, 0]);
  ctx.clip();
  const gold = ctx.createLinearGradient(pad, pad, pad + cw, pad + 285);
  gold.addColorStop(0, "#ead59f");
  gold.addColorStop(0.5, "#c9a45c");
  gold.addColorStop(1, "#ead59f");
  ctx.fillStyle = gold;
  ctx.fillRect(pad, pad, cw, 285);
  ctx.restore();

  ctx.textAlign = "center";
  ctx.fillStyle = "#2b1219";
  ctx.font = '500 22px "Jost", sans-serif';
  ctx.fillText("ADMIT TWO  ·  SEALED", W / 2, pad + 92);

  ctx.font = 'italic 600 94px "Playfair Display", Georgia, serif';
  ctx.fillText("It's a date", W / 2, pad + 210);

  // Rows
  const rows: Array<{ label: string; value: string }> = [
    { label: "DATE", value: format(parseISO(plan.planDate), "EEEE, d MMMM yyyy") },
    { label: "TIME", value: plan.planTime },
    { label: "PLACE", value: plan.place },
    { label: "FOOD", value: plan.food },
  ];
  if (plan.note.trim() !== "") {
    rows.push({ label: "NOTE", value: `“${plan.note.trim()}”` });
  }

  let y = pad + 390;
  const xLabel = pad + 72;
  const xVal = pad + 250;
  const maxValW = cw - 320;

  ctx.textAlign = "left";
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    ctx.fillStyle = "#d9ba76";
    ctx.font = '500 21px "Jost", sans-serif';
    ctx.fillText(row.label, xLabel, y);

    ctx.fillStyle = "#f7efe0";
    ctx.font = row.label === "NOTE" ? 'italic 400 34px "Cormorant Garamond", Georgia, serif' : '500 40px "Cormorant Garamond", Georgia, serif';
    const lines = wrapCanvasText(ctx, row.value, maxValW).slice(0, 3);
    lines.forEach((line, idx) => {
      ctx.fillText(line, xVal, y + idx * 46);
    });

    const rowHeight = Math.max(82, lines.length * 46 + 40);
    if (i < rows.length - 1) {
      ctx.strokeStyle = "rgba(218, 186, 118, 0.22)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(xLabel, y + rowHeight - 40);
      ctx.lineTo(pad + cw - 72, y + rowHeight - 40);
      ctx.stroke();
    }
    y += rowHeight;
  }

  // Footer
  ctx.textAlign = "center";
  ctx.strokeStyle = "rgba(218, 186, 118, 0.35)";
  ctx.setLineDash([8, 8]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(pad + 64, H - pad - 205);
  ctx.lineTo(pad + cw - 64, H - pad - 205);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = "#c9566e";
  ctx.font = '44px Georgia, serif';
  ctx.fillText("♥", W / 2, H - pad - 140);

  ctx.fillStyle = "#e8d7ae";
  ctx.font = 'italic 500 34px "Playfair Display", Georgia, serif';
  ctx.fillText(`made by naod to ${HER_NAME}`, W / 2, H - pad - 76);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Could not create screenshot."))), "image/png");
  });
}

function Ticket({ plan }: { plan: PlanInput }) {
  const [saving, setSaving] = useState(false);

  const handleScreenshot = async () => {
    setSaving(true);
    try {
      const blob = await renderInvitationCardBlob(plan);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "our-date-invitation.png";
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 2000);
      toast.success("Invitation card saved!");
    } catch {
      toast.error("Could not save the card. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const rows = [
    { label: "Date", value: format(parseISO(plan.planDate), "EEEE, d MMMM yyyy") },
    { label: "Time", value: plan.planTime },
    { label: "Place", value: plan.place },
    { label: "Food", value: plan.food },
  ];
  return (
    <div className="animate-rise mx-auto max-w-xl overflow-hidden rounded-3xl border border-primary/50 bg-card shadow-luxe">
      <div className="bg-gold px-6 py-5 text-center text-primary-foreground">
        <p className="text-[0.65rem] uppercase tracking-[0.42em]">Admit two · Sealed</p>
        <p className="font-queen text-4xl font-semibold italic leading-tight sm:text-5xl">It&apos;s a date</p>
      </div>
      <dl className="divide-y divide-border px-6">
        {rows.map((row) => (
          <div key={row.label} className="grid grid-cols-[5rem_minmax(0,1fr)] items-baseline gap-4 py-4">
            <dt className="eyebrow">{row.label}</dt>
            <dd className="font-display text-xl text-foreground">{row.value}</dd>
          </div>
        ))}
        {plan.note !== "" && (
          <div className="grid grid-cols-[5rem_minmax(0,1fr)] items-baseline gap-4 py-4">
            <dt className="eyebrow">Note</dt>
            <dd className="font-display text-lg italic text-foreground/90">“{plan.note}”</dd>
          </div>
        )}
      </dl>
      <div className="border-t border-dashed border-primary/40 px-6 py-6 text-center">
        <Heart className="mx-auto size-6 fill-rose text-rose" />
        <p className="mt-3 font-display text-lg italic text-muted-foreground">
          Your wish is saved &amp; on its way to me. Leave the rest to me,{" "}
          <span className="text-gold">{HER_NAME.toLowerCase()}</span>.
        </p>

        <Button
          type="button"
          onClick={handleScreenshot}
          disabled={saving}
          className="mt-5 h-11 rounded-full bg-gold px-6 text-xs font-medium uppercase tracking-[0.22em] text-primary-foreground hover:opacity-90"
        >
          <Camera className="size-4" /> {saving ? "Saving card…" : "Screenshot invitation card"}
        </Button>

        <p className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-accent/30 px-3.5 py-1.5 text-[0.7rem] uppercase tracking-[0.22em] text-primary">
          <Lock className="size-3" /> This page is now sealed just for us
        </p>
      </div>
    </div>
  );
}

function FlyingPost() {
  return (
    <div className="mx-auto flex min-h-80 max-w-md flex-col items-center justify-center overflow-hidden rounded-3xl border border-primary/40 bg-card/75 px-6 py-12 text-center shadow-luxe backdrop-blur-sm">
      <div className="relative flex h-28 w-full items-center justify-center">
        <div className="animate-fly-post relative flex size-24 items-center justify-center rounded-2xl border border-primary/50 bg-gold text-primary-foreground shadow-lg">
          <Send className="size-10 -translate-x-0.5 translate-y-0.5" />
          <Heart className="absolute -right-2 -top-2 size-6 fill-rose text-rose" />
        </div>
        <Sparkles aria-hidden className="absolute left-1/3 top-4 size-4 animate-pulse text-primary" />
        <Sparkles aria-hidden className="absolute right-1/4 bottom-4 size-5 animate-pulse text-primary/80" />
      </div>
      <p className="eyebrow mt-4">Sending your letter</p>
      <p className="mt-2 font-display text-2xl italic text-foreground">
        Your wishes are flying straight to Naod…
      </p>
    </div>
  );
}

export function Planner({
  inviteKey,
  unlockProof,
  options,
  onSealed,
}: {
  inviteKey: string;
  unlockProof: string;
  options?: PlannerOptions;
  onSealed: () => void;
}) {
  const placeOptions = options?.places && options.places.length > 0 ? options.places : DEFAULT_PLANNER_OPTIONS.places;
  const foodOptions = options?.foods && options.foods.length > 0 ? options.foods : DEFAULT_PLANNER_OPTIONS.foods;
  const [date, setDate] = useState<Date | undefined>(ANNIVERSARY_DAY);
  const [time, setTime] = useState("");
  const [place, setPlace] = useState("");
  const [food, setFood] = useState("");
  const [note, setNote] = useState("");
  const [sent, setSent] = useState<PlanInput | null>(null);
  const [isFlying, setIsFlying] = useState(false);
  const flyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (flyTimerRef.current !== null) window.clearTimeout(flyTimerRef.current);
    };
  }, []);

  const send = useServerFn(submitPlan);
  const mutation = useMutation({
    mutationFn: (plan: PlanInput) => send({ data: { ...plan, key: inviteKey, unlockProof } }),
    onSuccess: (result, plan) => {
      if (!result.ok) {
        toast.error(result.error ?? "That didn't send. Please try once more.");
        return;
      }
      setIsFlying(true);
      onSealed();
      flyTimerRef.current = window.setTimeout(() => {
        setIsFlying(false);
        setSent(plan);
        toast.success("Your wish is saved and sealed!");
      }, 2150);
    },
    onError: () => toast.error("That didn't send. Please try once more."),
  });

  if (isFlying) return <FlyingPost />;
  if (sent) return <Ticket plan={sent} />;

  const isPreset = (value: string, options: ReadonlyArray<{ label: string }>) =>
    options.some((option) => option.label === value);
  const timeIsPreset = (TIME_OPTIONS as readonly string[]).includes(time);

  const submit = () => {
    const parsed = planSchema.safeParse({
      planDate: date ? format(date, "yyyy-MM-dd") : "",
      planTime: time,
      place,
      food,
      note,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Please choose all four.");
      return;
    }
    mutation.mutate(parsed.data);
  };

  return (
    <div className="mx-auto grid max-w-3xl gap-5">
      <Step n={1} icon={<CalendarHeart className="size-5" />} title="Choose the day">
        <div className="flex justify-center">
          <Calendar
            mode="single"
            selected={date}
            onSelect={setDate}
            defaultMonth={ANNIVERSARY_DAY}
            disabled={{ before: new Date() }}
            className="rounded-2xl border border-border bg-background/40 [--cell-size:2.4rem]"
          />
        </div>
        <p className="mt-4 text-center font-display text-lg italic text-muted-foreground">
          {date ? format(date, "EEEE, d MMMM yyyy") : "No day chosen yet"}
        </p>
      </Step>

      <Step n={2} icon={<Clock className="size-5" />} title="Choose the time">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {TIME_OPTIONS.map((option) => (
            <Choice key={option} label={option} selected={time === option} onSelect={() => setTime(option)} />
          ))}
        </div>
        <Input
          aria-label="Another time"
          placeholder="Or write another time"
          className="mt-3 h-11 bg-background/40"
          value={timeIsPreset ? "" : time}
          onChange={(event) => setTime(event.target.value)}
          maxLength={40}
        />
      </Step>

      <Step n={3} icon={<MapPin className="size-5" />} title="Choose the place">
        <div className="grid gap-3 sm:grid-cols-2">
          {placeOptions.map((option) => (
            <Choice
              key={option.label}
              label={option.label}
              hint={option.hint}
              selected={place === option.label}
              onSelect={() => setPlace(option.label)}
            />
          ))}
        </div>
        <Input
          aria-label="Another place"
          placeholder="Or name a place you love"
          className="mt-3 h-11 bg-background/40"
          value={isPreset(place, placeOptions) ? "" : place}
          onChange={(event) => setPlace(event.target.value)}
          maxLength={120}
        />
      </Step>

      <Step n={4} icon={<Utensils className="size-5" />} title="Choose the food">
        <div className="grid gap-3 sm:grid-cols-2">
          {foodOptions.map((option) => (
            <Choice
              key={option.label}
              label={option.label}
              hint={option.hint}
              selected={food === option.label}
              onSelect={() => setFood(option.label)}
            />
          ))}
        </div>
        <Input
          aria-label="Another food"
          placeholder="Or tell me what you're craving"
          className="mt-3 h-11 bg-background/40"
          value={isPreset(food, foodOptions) ? "" : food}
          onChange={(event) => setFood(event.target.value)}
          maxLength={120}
        />
        <Textarea
          aria-label="A little wish"
          placeholder="Anything else you wish for that night? (optional)"
          className="mt-3 min-h-24 bg-background/40"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          maxLength={500}
        />
      </Step>

      <Button
        size="lg"
        onClick={submit}
        disabled={mutation.isPending}
        className="mx-auto h-14 rounded-full bg-gold px-10 text-xs uppercase tracking-[0.3em] text-primary-foreground animate-glow hover:opacity-90"
      >
        {mutation.isPending ? "Sealing…" : "Seal our date"}
      </Button>
      <p className="text-center text-xs text-muted-foreground">
        Once you seal your date, your choices are saved and this invitation closes automatically.
      </p>
    </div>
  );
}
