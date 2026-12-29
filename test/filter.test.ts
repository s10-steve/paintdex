import { describe, it, expect } from "vitest";
import { hexToLab, hueFamily } from "@/lib/color";
import { filterPaints, findSimilar } from "@/lib/paints/filter";
import type { BrowsePaint, PaintRecord, PaintWithLab } from "@/lib/paints/types";

// Carries both the full Lab triple (for findSimilar) and the lightness `l`
// (for filterPaints), so the same records satisfy PaintWithLab and BrowsePaint.
function make(p: PaintRecord): PaintWithLab & BrowsePaint {
  const lab = hexToLab(p.hex);
  return { ...p, format: "brush", binder: "acrylic", lab, l: lab[0], family: hueFamily(p.hex) };
}

const paints: (PaintWithLab & BrowsePaint)[] = [
  make({ id: "citadel-abaddon-black", name: "Abaddon Black", brand: "Citadel", range: "Base", type: "opaque", hex: "#000000", discontinued: false }),
  make({ id: "citadel-mephiston-red", name: "Mephiston Red", brand: "Citadel", range: "Base", type: "opaque", hex: "#9A1115", discontinued: false }),
  make({ id: "vallejo-black", name: "Black", brand: "Vallejo", range: "Model Color", type: "opaque", hex: "#0A0A0A", discontinued: false }),
  make({ id: "vallejo-old-red", name: "Old Red", brand: "Vallejo", range: "Game Color", type: "opaque", hex: "#A01418", discontinued: true }),
  make({ id: "tamiya-panel-line-dark-brown", name: "Panel Line Accent Color: Dark Brown", brand: "Tamiya", range: "Panel Line Accent", type: "wash", hex: "#4A342A", discontinued: false, code: "87140" }),
];

describe("filterPaints", () => {
  it("hides discontinued by default and shows them when asked", () => {
    expect(filterPaints(paints, {}).length).toBe(4);
    expect(filterPaints(paints, { includeDiscontinued: true }).length).toBe(5);
  });

  it("finds a renumbered paint by either code", () => {
    const moved = make({ id: "ak-x", name: "X", brand: "AK Interactive", range: "Real Colors", type: "opaque", hex: "#335533", discontinued: false, code: "RC804", oldCode: "RC001" });
    expect(filterPaints([moved], { search: "rc001" })).toHaveLength(1);
    expect(filterPaints([moved], { search: "rc804" })).toHaveLength(1);
  });

  it("filters by brand (OR within facet)", () => {
    const r = filterPaints(paints, { brands: ["Vallejo"] });
    expect(r.map((p) => p.id)).toEqual(["vallejo-black"]);
  });

  it("searches across name and brand", () => {
    expect(filterPaints(paints, { search: "black" }).length).toBe(2);
    expect(filterPaints(paints, { search: "mephiston" }).map((p) => p.id)).toEqual([
      "citadel-mephiston-red",
    ]);
  });

  it("matches every word of a multi-word query anywhere in the paint", () => {
    // The reported bug: the words are all there, just not contiguous.
    expect(filterPaints(paints, { search: "panel line dark brown" }).map((p) => p.id)).toEqual([
      "tamiya-panel-line-dark-brown",
    ]);
    // Order within the query doesn't matter.
    expect(filterPaints(paints, { search: "brown dark panel" }).map((p) => p.id)).toEqual([
      "tamiya-panel-line-dark-brown",
    ]);
    // A contiguous phrase still works (regression guard).
    expect(filterPaints(paints, { search: "accent color: dark" }).map((p) => p.id)).toEqual([
      "tamiya-panel-line-dark-brown",
    ]);
  });

  it("matches tokens across different fields, and rejects an absent token", () => {
    expect(filterPaints(paints, { search: "mephiston citadel" }).map((p) => p.id)).toEqual([
      "citadel-mephiston-red",
    ]);
    expect(filterPaints(paints, { search: "87140 tamiya" }).map((p) => p.id)).toEqual([
      "tamiya-panel-line-dark-brown",
    ]);
    expect(filterPaints(paints, { search: "mephiston vallejo" })).toEqual([]);
  });

  it("finds a relabelled paint by its former brand, and nothing newer", () => {
    const renamed = [
      make({ id: "citadel-mephiston-red", name: "Mephiston Red", brand: "Warhammer", range: "Base", type: "opaque", hex: "#9A1115", discontinued: false }),
      make({ id: "warhammer-bloodtoof-red-3", name: "Bloodtoof Red 3", brand: "Warhammer", range: "Tone Pro", type: "opaque", hex: "#AD082B", discontinued: false }),
    ];
    expect(filterPaints(renamed, { search: "citadel red" }).map((p) => p.id)).toEqual([
      "citadel-mephiston-red",
    ]);
    expect(filterPaints(renamed, { search: "warhammer red" })).toHaveLength(2);
  });

  it("searches every range a paint is listed in", () => {
    const shared = make({ id: "ak-x", name: "X", brand: "AK Interactive", range: "Real Colors - WWII", ranges: ["Real Colors - Air", "Real Colors - WWII"], type: "opaque", hex: "#335533", discontinued: false });
    expect(filterPaints([shared], { search: "real colors air" })).toHaveLength(1);
    expect(filterPaints([shared], { ranges: ["Real Colors - Air"] })).toHaveLength(1);
  });

  it("treats a blank or whitespace-only query as no query", () => {
    expect(filterPaints(paints, { search: "" }).length).toBe(4);
    expect(filterPaints(paints, { search: "   " }).length).toBe(4);
  });

  it("finds Pro Acryl by its maker, and typed as one word", () => {
    const jade = make({ id: "pro-acryl-jade", name: "Jade", brand: "Pro Acryl", range: "Standard Colors", type: "opaque", hex: "#0D6161", discontinued: false });
    for (const search of ["monument jade", "proacryl", "pro acryl"]) {
      expect(filterPaints([...paints, jade], { search }).map((p) => p.id)).toEqual(["pro-acryl-jade"]);
    }
  });

  it("orders matches by relevance, not alphabetically", () => {
    // Vallejo's "Black" is the name exactly; Citadel's merely contains the word,
    // so the exact match leads despite "Abaddon Black" sorting first by name.
    expect(filterPaints(paints, { search: "black" })[0].id).toBe("vallejo-black");

    // An explicit sort still wins over relevance.
    expect(filterPaints(paints, { search: "black" }, "brand").map((p) => p.id)).toEqual([
      "citadel-abaddon-black",
      "vallejo-black",
    ]);
  });

  it("ignores accents, in the name and in the query", () => {
    const mork = { ...paints[0], id: "vallejo-mork-blue", name: "Mörk Blue" };
    const other = { ...paints[0], id: "other", name: "Other" };
    for (const search of ["mork", "Mörk", "mo\u0308rk"]) {
      expect(filterPaints([mork, other], { search }).map((p) => p.id)).toEqual([mork.id]);
    }
  });

  it("filters by colour family", () => {
    const reds = filterPaints(paints, { families: ["red"], includeDiscontinued: true });
    expect(reds.every((p) => p.family === "red")).toBe(true);
    expect(reds.length).toBe(2);
  });

  it("sorts by lightness", () => {
    const r = filterPaints(paints, { includeDiscontinued: true }, "lightness");
    const lightness = r.map((p) => p.l);
    expect(lightness).toEqual([...lightness].sort((a, b) => a - b));
  });
});

describe("findSimilar", () => {
  const target = paints[0]; // Abaddon Black

  it("ranks the closest colour first and excludes the target", () => {
    const r = findSimilar(paints, target);
    expect(r[0].paint.id).toBe("vallejo-black");
    expect(r.find((s) => s.paint.id === target.id)).toBeUndefined();
  });

  it("excludes discontinued by default", () => {
    const r = findSimilar(paints, paints[1]);
    expect(r.find((s) => s.paint.discontinued)).toBeUndefined();
  });
});
