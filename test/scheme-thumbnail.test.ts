import { describe, it, expect } from "vitest";
import { thumbnailBars } from "@/lib/scheme/thumbnail";
import type { SchemeElement } from "@/lib/scheme/types";

const element = (id: string, painted = true): SchemeElement =>
  ({
    id,
    name: id,
    paints: painted
      ? [{ id: `${id}-p`, name: "P", brand: "B", range: "R", hex: "#336699", role: "base" }]
      : [],
  }) as SchemeElement;

const elements = (n: number) => Array.from({ length: n }, (_, i) => element(`e${i}`));
const sum = (xs: { share: number }[]) => xs.reduce((a, b) => a + b.share, 0);

describe("thumbnailBars", () => {
  it("is empty for a scheme with nothing to show", () => {
    expect(thumbnailBars([])).toEqual([]);
    expect(thumbnailBars([element("bare", false)])).toEqual([]);
  });

  it.each([1, 2, 3, 4, 5, 12])("fills the width with %i elements", (n) => {
    expect(sum(thumbnailBars(elements(n)))).toBeCloseTo(1, 3);
  });

  it("stops at five", () => {
    expect(thumbnailBars(elements(12)).map((b) => b.id)).toEqual(["e0", "e1", "e2", "e3", "e4"]);
  });

  it("gives the first three most of it", () => {
    const bars = thumbnailBars(elements(5));
    expect(sum(bars.slice(0, 3))).toBeCloseTo(0.78, 3);
    // Every lead outranks every accent, or the split isn't doing its job.
    expect(Math.min(...bars.slice(0, 3).map((b) => b.share))).toBeGreaterThan(
      Math.max(...bars.slice(3).map((b) => b.share)),
    );
  });

  it("doesn't spend a lead's place on an element with no paints", () => {
    const bars = thumbnailBars([element("bare", false), ...elements(3)]);
    expect(bars.map((b) => b.id)).toEqual(["e0", "e1", "e2"]);
  });

  it("draws an element's own colour", () => {
    expect(thumbnailBars([element("a")])[0].background.toLowerCase()).toContain("#336699");
  });
});
