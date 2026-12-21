import { Copy, Download, ExternalLink, Link2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { buildHeartQr } from "@/lib/heart-qr";

// Print colours: fixed, high-contrast burgundy dots on soft blush inside a gold heart.
const PAPER = "#ffffff";
const HEART = "#fff4f2";
const DOT = "#4a0d1b";
const EDGE = "#c9a45c";
const SIZE = 1400;

function isInsideFinder(mCol: number, mRow: number, count: number): boolean {
  const inTopLeft = mCol < 7 && mRow < 7;
  const inTopRight = mCol >= count - 7 && mRow < 7;
  const inBottomLeft = mCol < 7 && mRow >= count - 7;
  return inTopLeft || inTopRight || inBottomLeft;
}

function drawRoundedEye(ctx: CanvasRenderingContext2D, x: number, y: number, cell: number) {
  const s = cell * 7;
  ctx.fillStyle = DOT;
  ctx.beginPath();
  ctx.roundRect(x, y, s, s, cell * 1.9);
  ctx.fill();

  ctx.fillStyle = HEART;
  ctx.beginPath();
  ctx.roundRect(x + cell, y + cell, cell * 5, cell * 5, cell * 1.25);
  ctx.fill();

  ctx.fillStyle = DOT;
  ctx.beginPath();
  ctx.roundRect(x + cell * 2, y + cell * 2, cell * 3, cell * 3, cell * 0.9);
  ctx.fill();
}

function draw(canvas: HTMLCanvasElement, text: string) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const qr = buildHeartQr(text);
  const pad = 70;
  const cell = (SIZE - pad * 2) / Math.max(qr.cols, qr.rows);
  const ox = (SIZE - qr.cols * cell) / 2;
  const oy = (SIZE - qr.rows * cell) / 2;

  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, SIZE, SIZE);

  // Seamless blush heart background (no stark square box breaking the heart shape).
  ctx.beginPath();
  qr.outline.forEach((point, i) => {
    const x = ox + point.x * cell;
    const y = oy + point.y * cell;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.fillStyle = HEART;
  ctx.fill();
  ctx.lineWidth = cell * 0.72;
  ctx.lineJoin = "round";
  ctx.strokeStyle = EDGE;
  ctx.stroke();

  // Every single dot inside the heart shares the exact same circle shape, size, and colour.
  const dotRadius = cell * 0.43;
  ctx.fillStyle = DOT;
  for (const item of qr.cells) {
    if (item.kind === "data") {
      const mCol = item.col - qr.qrStart.col;
      const mRow = item.row - qr.qrStart.row;
      if (isInsideFinder(mCol, mRow, qr.qrStart.count)) continue;
    }
    const cx = ox + item.col * cell + cell / 2;
    const cy = oy + item.row * cell + cell / 2;
    ctx.beginPath();
    ctx.arc(cx, cy, dotRadius, 0, Math.PI * 2);
    ctx.fill();
  }

  // Matching softly-rounded finder eyes so phone cameras lock on instantly.
  const { col: qCol, row: qRow, count } = qr.qrStart;
  drawRoundedEye(ctx, ox + qCol * cell, oy + qRow * cell, cell);
  drawRoundedEye(ctx, ox + (qCol + count - 7) * cell, oy + qRow * cell, cell);
  drawRoundedEye(ctx, ox + qCol * cell, oy + (qRow + count - 7) * cell, cell);
}

export function HeartQrCard({ inviteToken }: { inviteToken?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [link, setLink] = useState("");
  const [isPrivateAddress, setIsPrivateAddress] = useState(false);

  useEffect(() => {
    const { origin, hostname } = window.location;
    const url = inviteToken ? `${origin}/?key=${encodeURIComponent(inviteToken)}` : `${origin}/`;
    setLink(url);
    setIsPrivateAddress(hostname === "localhost" || hostname.includes("preview") || hostname.includes("sandbox"));
  }, [inviteToken]);

  useEffect(() => {
    if (canvasRef.current && link.trim() !== "") draw(canvasRef.current, link.trim());
  }, [link]);

  const toBlob = () =>
    new Promise<Blob>((resolve, reject) => {
      const canvas = canvasRef.current;
      if (!canvas) return reject(new Error("The code is not ready yet."));
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("The code is not ready yet."))), "image/png");
    });

  const copyImage = async () => {
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": toBlob() })]);
      toast.success("Heart QR code copied.");
    } catch {
      toast.error("Copying isn't allowed here. Use Download instead.");
    }
  };

  const download = async () => {
    try {
      const url = URL.createObjectURL(await toBlob());
      const a = document.createElement("a");
      a.href = url;
      a.download = "anniversary-heart-qr.png";
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch {
      toast.error("The code could not be downloaded.");
    }
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(link.trim());
      toast.success("Private QR link copied.");
    } catch {
      toast.error("Copying isn't allowed here.");
    }
  };

  return (
    <div className="grid gap-6 md:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] md:items-center">
      <canvas
        ref={canvasRef}
        width={SIZE}
        height={SIZE}
        role="img"
        aria-label="Heart-shaped QR code"
        className="mx-auto aspect-square w-full max-w-80 rounded-3xl shadow-luxe"
      />
      <div className="min-w-0 space-y-4">
        <div className="space-y-2">
          <Label htmlFor="qr-link">Private QR address (only this link opens her page)</Label>
          <Input
            id="qr-link"
            value={link}
            onChange={(event) => setLink(event.target.value)}
            className="h-11 bg-background/40"
            inputMode="url"
          />
        </div>
        {isPrivateAddress && (
          <p role="note" className="rounded-xl border border-primary/40 bg-accent/30 p-3 text-sm text-foreground/90">
            This is your private preview address, which she cannot open. Publish the site, open this page on the
            published address, then copy the code from there.
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button onClick={copyImage} className="rounded-full">
            <Copy /> Copy QR code
          </Button>
          <Button onClick={download} variant="outline" className="rounded-full">
            <Download /> Download
          </Button>
          <Button onClick={copyLink} variant="ghost" className="rounded-full">
            <Link2 /> Copy link
          </Button>
          {link && (
            <Button asChild variant="ghost" className="rounded-full">
              <a href={link} target="_blank" rel="noreferrer">
                <ExternalLink /> Test link
              </a>
            </Button>
          )}
        </div>
        <p className="text-sm text-muted-foreground">
          All dots across the heart now share one uniform design. Print it on a card or tag and test-scan once before
          giving it to her.
        </p>
      </div>
    </div>
  );
}
