import { describe, it, expect } from "vitest";
import { hexToLab, labToHex } from "@/lib/color";
import { elementAverage, elementDots, paintDots, wheelPoint } from "@/lib/scheme/wheel";
import type { SchemeElement, SchemePaint } from "@/lib/scheme/types";

let n = 0;
const paint = (hex: string, over: Partial<SchemePaint> = {}): SchemePaint => ({
  id: `p${n++}`,
  name: hex,
  brand: "B",
  range: "R",
  hex,
  role: "base",
  ...over,
});
const element = (id: string, paints: SchemePaint[]): SchemeElement => ({ id, name: id, paints });

const lch = (l: number, c: number, h: number) =>
  labToHex([l, c * Math.cos((h * Math.PI) / 180), c * Math.sin((h * Math.PI) / 180)]);

describe("wheelPoint", () => {
  it("puts greys in the middle", () => {
    const { x, y } = wheelPoint("#808080");
    expect(x).toBeCloseTo(50, 0);
    expect(y).toBeCloseTo(50, 0);
  });

  it("puts red at the top and goes round clockwise through yellow", () => {
    const red = wheelPoint(lch(50, 40, 30));
    expect(red.x).toBeCloseTo(50, 0);
    expect(red.y).toBeLessThan(30);
    expect(wheelPoint(lch(50, 30, 120)).x).toBeGreaterThan(70);
  });

  it("moves outwards with saturation and never leaves the wheel", () => {
    const from = (hex: string) => {
      const { x, y } = wheelPoint(hex);
      return Math.hypot(x - 50, y - 50);
    };
    expect(from(lch(50, 40, 30))).toBeGreaterThan(from(lch(50, 10, 30)));
    // #0000FF is more saturated than the scale goes.
    expect(from("#0000FF")).toBeLessThanOrEqual(43.1);
  });
});

describe("elementAverage", () => {
  it("is null with no paints", () => {
    expect(elementAverage([])).toBeNull();
  });

  it("weights a base over a highlight, as the bar does", () => {
    const [l] = hexToLab(
      elementAverage([paint("#000000"), paint("#FFFFFF", { role: "highlight" })]) as string,
    );
    expect(l).toBeGreaterThan(5);
    expect(l).toBeLessThan(50);
  });

  it("leaves washes out, unless a wash is all there is", () => {
    const base = paint("#AA3322");
    const wash = paint("#001100", { role: "wash" });
    expect(elementAverage([base, wash])).toBe(elementAverage([base]));
    expect(elementAverage([wash])).toBe("#001100");
  });

  it("reads a mix as its blended colour", () => {
    const mixed = paint("#FFFFFF", { parts: 1, mix: [{ name: "k", brand: "B", range: "R", hex: "#000000", parts: 1 }] });
    expect(elementAverage([mixed])).not.toBe("#FFFFFF");
  });
});

describe("dots", () => {
  it("gives each element with paints one dot, larger areas larger", () => {
    const dots = elementDots([
      element("armour", [paint("#AA3322")]),
      element("empty", []),
      element("lenses", [paint("#22AA33")]),
    ]);
    expect(dots.map((d) => d.elementId)).toEqual(["armour", "lenses"]);
    expect(dots[0].size).toBeGreaterThan(dots[1].size);
  });

  it("draws a paint used twice once, belonging to both elements", () => {
    const a = paint("#221100", { name: "Nuln Oil", role: "wash" });
    const b = { ...a, id: "other" };
    const dots = paintDots([element("e1", [a, paint("#AA3322")]), element("e2", [b])]);
    expect(dots).toHaveLength(2);
    expect(dots[0].paintIds).toEqual([a.id, "other"]);
    expect(dots[0].elementIds).toEqual(["e1", "e2"]);
  });

  it("keeps two paints that share a name but not a colour", () => {
    const dots = paintDots([
      element("e", [paint("#111111", { name: "Grey" }), paint("#999999", { name: "Grey" })]),
    ]);
    expect(dots).toHaveLength(2);
  });
});
