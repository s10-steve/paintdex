/**
 * The brand and range pages: their URLs (which are permanent once indexed),
 * that no paint is missing from its range's chart, and how a chart is ordered.
 */
import { describe, expect, it } from "vitest";
import {
  brandPath,
  browseHref,
  colourChart,
  formerRangeBrand,
  getBrandPage,
  getBrandPages,
  getRangePage,
  rangesOf,
  sampleColours,
} from "@/lib/paints/brand-pages";
import { filterPaints } from "@/lib/paints/filter";
import { readBrowseParams } from "@/lib/paints/filter-params";
import { getAllPaints, getBrands } from "@/lib/paints/load";
import type { BrowsePaint } from "@/lib/paints/types";

const pages = getBrandPages();
const ranges = pages.flatMap((b) => b.ranges);

describe("brand and range URLs", () => {
  it("are clean, unique, and cover every brand", () => {
    const paths = [...pages, ...ranges].map((p) => p.path);
    expect(new Set(paths).size).toBe(paths.length);
    for (const path of paths) {
      expect(path).toMatch(/^\/brands(\/[a-z0-9]+(-[a-z0-9]+)*){1,2}$/);
    }
    expect(pages.map((b) => b.brand)).toEqual(getBrands());
    expect(brandPath("AK Interactive")).toBe("/brands/ak-interactive");
  });

  it("resolve back to their page, and only to a real one", () => {
    expect(getRangePage("vallejo", "model-color")?.fullName).toBe("Vallejo Model Color");
    expect(getRangePage("vallejo", "tone-pro")).toBeUndefined();
    expect(getBrandPage("citadel")).toBeUndefined();
  });
});

describe("a range page", () => {
  it("lists every paint under each range it belongs to", () => {
    const listed = ranges.reduce((n, r) => n + r.paints.length, 0);
    expect(listed).toBe(getAllPaints().reduce((n, p) => n + rangesOf(p).length, 0));
  });

  it("doesn't say the brand twice", () => {
    expect(getRangePage("tamiya", "tamiya-spray")?.fullName).toBe("Tamiya Spray");
    expect(getRangePage("p3", "formula-p3")?.fullName).toBe("Privateer Press Formula P3");
  });

  it("says Citadel only of ranges that were sold as Citadel", () => {
    expect(formerRangeBrand(getRangePage("warhammer", "base")!)).toBe("Citadel");
    expect(formerRangeBrand(getRangePage("warhammer", "tone-pro")!)).toBeUndefined();
    expect(formerRangeBrand(getRangePage("vallejo", "model-color")!)).toBeUndefined();
  });

  // Browse's range filter reads a paint's primary range only, so it shows fewer
  // of the AK paints that are listed under several.
  it("links to a browse view holding the range's own paints", () => {
    const all = getAllPaints().map((p): BrowsePaint => ({ ...p, l: p.lab[0] }));
    for (const b of pages) {
      for (const r of b.ranges) {
        const params = new URL(browseHref(b.brand, r), "https://x.test").searchParams;
        const state = readBrowseParams(params);
        const shown = filterPaints(all, { ...state, inCollection: null }, state.sort);
        const expected = r.paints.filter(
          (p) => p.range === r.range && (r.discontinued || !p.discontinued),
        );
        expect(new Set(shown.map((p) => p.id)), r.path).toEqual(
          new Set(expected.map((p) => p.id)),
        );
      }
    }
  });
});

describe("colourChart", () => {
  it("runs light to dark, with metallics and mediums in their own groups", () => {
    const groups = colourChart(getRangePage("vallejo", "arte-deco")!.paints);
    const labels = groups.map((g) => g.label);
    expect(labels[0]).toBe("Red");
    expect(labels.slice(-2)).toEqual(["Metallic", "Mediums & varnishes"]);
    for (const g of groups) {
      const l = g.paints.map((p) => p.lab[0]);
      expect(l).toEqual([...l].sort((a, b) => b - a));
      if (g.label !== "Metallic" && g.label !== "Mediums & varnishes") {
        expect(g.paints.some((p) => p.metallic)).toBe(false);
      }
    }
  });
});

describe("sampleColours", () => {
  it("never repeats a paint to fill the strip", () => {
    const { paints } = getRangePage("warhammer", "glaze")!;
    expect(sampleColours(paints)).toHaveLength(paints.length);
    expect(sampleColours(getRangePage("vallejo", "model-color")!.paints, 10)).toHaveLength(10);
  });
});
