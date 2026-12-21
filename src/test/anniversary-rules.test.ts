import { describe, expect, it } from "vitest";

import { canAddGalleryPhoto, planSchema } from "@/lib/anniversary";
import { buildHeartQr, insideHeart } from "@/lib/heart-qr";

describe("gallery", () => {
  it("holds at most 10 photos", () => {
    expect(canAddGalleryPhoto(9)).toBe(true);
    expect(canAddGalleryPhoto(10)).toBe(false);
  });
});

describe("date plan", () => {
  const full = { planDate: "2027-01-06", planTime: "8:00 PM", place: "Rooftop", food: "Italian", note: "" };

  it("accepts a plan with date, time, place and food", () => {
    expect(planSchema.safeParse(full).success).toBe(true);
  });

  it.each(["planDate", "planTime", "place", "food"] as const)("refuses a plan without %s", (field) => {
    expect(planSchema.safeParse({ ...full, [field]: "" }).success).toBe(false);
  });
});

describe("heart QR code", () => {
  const qr = buildHeartQr("https://our-anniversary.example.app/");

  it("keeps the whole scannable code inside the heart", () => {
    const { col, row, size } = qr.codeBox;
    // Corners of the code box, mapped back from the outline's own bounds.
    const xs = qr.outline.map((p) => p.x);
    const ys = qr.outline.map((p) => p.y);
    expect(col).toBeGreaterThan(Math.min(...xs));
    expect(col + size).toBeLessThan(Math.max(...xs));
    expect(row).toBeGreaterThan(Math.min(...ys));
    expect(row + size).toBeLessThan(Math.max(...ys));
    expect(insideHeart(0.69, 1)).toBe(true);
    expect(insideHeart(0.69, -0.38)).toBe(true);
  });

  it("leaves a clear margin around the code and decorates the rest of the heart", () => {
    const { col, row, size } = qr.codeBox;
    const inBox = (c: number, r: number) => c >= col && c < col + size && r >= row && r < row + size;
    const deco = qr.cells.filter((cell) => cell.kind === "deco");
    const data = qr.cells.filter((cell) => cell.kind === "data");
    expect(deco.length).toBeGreaterThan(100);
    expect(deco.some((cell) => inBox(cell.col, cell.row))).toBe(false);
    expect(data.every((cell) => inBox(cell.col, cell.row))).toBe(true);
    const margin = 2;
    expect(
      data.every(
        (cell) =>
          cell.col >= col + margin &&
          cell.col < col + size - margin &&
          cell.row >= row + margin &&
          cell.row < row + size - margin,
      ),
    ).toBe(true);
  });
});
