import qrcode from "qrcode-generator";

// Heart curve: (x² + y² − 1)³ − x²y³ ≤ 0. It spans about x ∈ [−1.14, 1.14], y ∈ [−1, 1.24].
// The largest square that fits inside it is ~1.43 wide, centred at y ≈ 0.31.
const SQUARE = 1.38;
const SQUARE_CY = 0.31;
const QUIET = 2;
const BOUNDS = { left: -1.2, right: 1.2, top: 1.3, bottom: -1.06 };

export function insideHeart(x: number, y: number): boolean {
  const a = x * x + y * y - 1;
  return a * a * a - x * x * y * y * y <= 0;
}

export type HeartCell = { col: number; row: number; kind: "data" | "deco" };
export type HeartQr = {
  cols: number;
  rows: number;
  cells: HeartCell[];
  /** Heart outline in grid units (same space as col/row). */
  outline: Array<{ x: number; y: number }>;
  /** The square that holds the real code plus its quiet margin, in grid units. */
  codeBox: { col: number; row: number; size: number };
  /** Exact grid position and module count of the inner QR matrix (for clean finder eyes). */
  qrStart: { col: number; row: number; count: number };
};

// Stable pseudo-random so the decoration never changes between renders.
function speckle(col: number, row: number): number {
  let h = (col * 374761393 + row * 668265263) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  h ^= h >>> 16;
  return (h >>> 0) % 100;
}

/**
 * Lays a real QR code in the middle of a heart and fills the rest of the heart
 * with decorative dots, so the whole code reads as a heart but still scans.
 */
export function buildHeartQr(text: string): HeartQr {
  const qr = qrcode(0, "H");
  qr.addData(text);
  qr.make();
  const count = qr.getModuleCount();
  const n = count + QUIET * 2;
  const unit = SQUARE / n;
  const x0 = -SQUARE / 2;
  const yTop = SQUARE_CY + SQUARE / 2;

  const left = Math.ceil((x0 - BOUNDS.left) / unit);
  const top = Math.ceil((BOUNDS.top - yTop) / unit);
  const bottom = Math.ceil((SQUARE_CY - SQUARE / 2 - BOUNDS.bottom) / unit);
  const cols = n + left * 2;
  const rows = n + top + bottom;

  const toX = (col: number) => x0 + (col - left) * unit;
  const toY = (row: number) => yTop - (row - top) * unit;

  const cells: HeartCell[] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const qc = col - left;
      const qrow = row - top;
      if (qc >= 0 && qc < n && qrow >= 0 && qrow < n) {
        const m = qc - QUIET;
        const mr = qrow - QUIET;
        if (m >= 0 && m < count && mr >= 0 && mr < count && qr.isDark(mr, m)) {
          cells.push({ col, row, kind: "data" });
        }
        continue;
      }
      const fits =
        insideHeart(toX(col), toY(row)) &&
        insideHeart(toX(col + 1), toY(row)) &&
        insideHeart(toX(col), toY(row + 1)) &&
        insideHeart(toX(col + 1), toY(row + 1));
      if (fits && speckle(col, row) < 52) cells.push({ col, row, kind: "deco" });
    }
  }

  // Outline: cast rays from a point inside the heart and find where each leaves it.
  const outline: Array<{ x: number; y: number }> = [];
  const steps = 360;
  for (let i = 0; i < steps; i++) {
    const angle = (i / steps) * Math.PI * 2;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    let lo = 0;
    let hi = 2;
    for (let k = 0; k < 28; k++) {
      const mid = (lo + hi) / 2;
      if (insideHeart(dx * mid, SQUARE_CY + dy * mid)) lo = mid;
      else hi = mid;
    }
    outline.push({
      x: (dx * lo - x0) / unit + left,
      y: (yTop - (SQUARE_CY + dy * lo)) / unit + top,
    });
  }

  return {
    cols,
    rows,
    cells,
    outline,
    codeBox: { col: left, row: top, size: n },
    qrStart: { col: left + QUIET, row: top + QUIET, count },
  };
}
