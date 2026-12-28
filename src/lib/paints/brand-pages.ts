/**
 * What the `/brands` pages show: every brand and range with its URL, and a
 * range's paints arranged as a colour chart.
 *
 * Build-time only — it reads the whole catalogue through `load.ts`, so a client
 * component must never import it. Server components pass what's needed as props.
 */
import { COLOUR_FAMILIES } from "@/lib/color";
import { formerBrand } from "./brand-aliases";
import { facetLabel } from "./facet-availability";
import { getAllPaints, getBrands } from "./load";
import { rangeInfo } from "./ranges";
import { VALUE_LABELS, type PaintWithLab } from "./types";

export interface ChartGroup {
  label: string;
  paints: PaintWithLab[];
}

export interface RangePage {
  /** The catalogue's own string: what `?range=` and `ranges.json` are keyed on. */
  range: string;
  /** The range's name for display. */
  name: string;
  /** Name with its brand, for titles and headings: "Vallejo Model Color". */
  fullName: string;
  /** Path of the page, `/brands/vallejo/model-color`. */
  path: string;
  slug: string;
  discontinued: boolean;
  /** Every paint listed under the range, in chart order. */
  paints: PaintWithLab[];
}

export interface BrandPage {
  brand: string;
  slug: string;
  path: string;
  /** What the brand's older paints were sold as ("Citadel"), if it was renamed. */
  former?: string;
  /** Every paint, in chart order. */
  paints: PaintWithLab[];
  /** Biggest first, with ranges no longer sold at the end. */
  ranges: RangePage[];
}

export const brandSlug = (brand: string): string =>
  brand.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

export const brandPath = (brand: string): string => `/brands/${brandSlug(brand)}`;

export function rangePath(brand: string, range: string): string {
  const info = rangeInfo(brand, range);
  if (!info) throw new Error(`No entry in data/ranges.json for ${brand} / ${range}`);
  return `${brandPath(brand)}/${info.slug}`;
}

/** Every range a paint is listed under: AK sells one bottle under several. */
export const rangesOf = (p: { range: string; ranges?: string[] }): string[] =>
  p.ranges ?? [p.range];

/** The brand goes in front unless the range already says it ("Tamiya Spray"). */
function withBrand(brand: string, name: string): string {
  return ` ${name} `.includes(` ${brand} `) ? name : `${brand} ${name}`;
}

const METALLIC = "Metallic";
const COLOURLESS = "Mediums & varnishes";

/**
 * A range as a colour chart: a group per colour family, light to dark within
 * each. Metallics get a group of their own, because a flat hex can't show what
 * sets them apart, and mediums and varnishes go last: they have no colour, so
 * their near-white placeholder would file them as neutrals.
 */
export function colourChart(paints: readonly PaintWithLab[]): ChartGroup[] {
  const groups = new Map<string, PaintWithLab[]>(
    [...COLOUR_FAMILIES.map((f) => facetLabel("families", f)), METALLIC, COLOURLESS].map(
      (label) => [label, []],
    ),
  );
  for (const p of paints) {
    const label =
      p.type === "medium" || p.type === "varnish"
        ? COLOURLESS
        : p.metallic
          ? METALLIC
          : facetLabel("families", p.family);
    groups.get(label)!.push(p);
  }
  return [...groups]
    .filter(([, list]) => list.length > 0)
    .map(([label, list]) => ({
      label,
      paints: list.sort((a, b) => b.lab[0] - a.lab[0] || a.name.localeCompare(b.name)),
    }));
}

let cache: BrandPage[] | null = null;

/** Every brand and its ranges, A–Z by brand. Memoized: each page asks for it. */
export function getBrandPages(): BrandPage[] {
  if (cache) return cache;
  const byRange = new Map<string, PaintWithLab[]>();
  for (const p of getAllPaints()) {
    for (const range of rangesOf(p)) {
      const key = `${p.brand}|${range}`;
      byRange.set(key, [...(byRange.get(key) ?? []), p]);
    }
  }
  cache = getBrands().map((brand) => {
    const own = getAllPaints().filter((p) => p.brand === brand);
    const ranges = [...new Set(own.flatMap(rangesOf))].map((range): RangePage => {
      const paints = colourChart(byRange.get(`${brand}|${range}`)!).flatMap((g) => g.paints);
      const name = range.replace(/\s+/g, " ").trim();
      return {
        range,
        name,
        fullName: withBrand(brand, name),
        path: rangePath(brand, range),
        slug: rangeInfo(brand, range)!.slug,
        discontinued: paints.every((p) => p.discontinued),
        paints,
      };
    });
    ranges.sort(
      (a, b) =>
        Number(a.discontinued) - Number(b.discontinued) ||
        b.paints.length - a.paints.length ||
        a.name.localeCompare(b.name),
    );
    return {
      brand,
      slug: brandSlug(brand),
      path: brandPath(brand),
      former: own.map(formerBrand).find(Boolean),
      paints: colourChart(own).flatMap((g) => g.paints),
      ranges,
    };
  });
  return cache;
}

export const getBrandPage = (slug: string): BrandPage | undefined =>
  getBrandPages().find((b) => b.slug === slug);

export const getRangePage = (brand: string, range: string): RangePage | undefined =>
  getBrandPage(brand)?.ranges.find((r) => r.slug === range);

/** The name the range used to be sold under, when that's true of all of it. */
export function formerRangeBrand(page: RangePage): string | undefined {
  const names = new Set(page.paints.map(formerBrand));
  return names.size === 1 ? [...names][0] : undefined;
}

/** "Brush-on · Acrylic": how the range comes and what binds it. */
export function rangeFormat(page: RangePage): string {
  const { format, binder } = rangeInfo(page.paints[0].brand, page.range)!;
  return `${VALUE_LABELS[format]} · ${VALUE_LABELS[binder]}`;
}

/** Up to `max` of the range's colours, evenly spaced through the chart. */
export function sampleColours(paints: readonly PaintWithLab[], max = 32): string[] {
  const n = Math.min(max, paints.length);
  return Array.from({ length: n }, (_, i) => paints[Math.floor((i * paints.length) / n)].hex);
}

/** The browse page, filtered to a brand or one of its ranges. */
export function browseHref(brand: string, page?: RangePage): string {
  const params = new URLSearchParams({ brand });
  if (page) params.set("range", page.range);
  // Browse hides discontinued paints unless asked, so without this a retired
  // range would open on an empty grid.
  if (page?.discontinued) params.set("disc", "1");
  return `/paints?${params}`;
}

export const paintCount = (n: number): string =>
  `${n.toLocaleString("en-GB")} paint${n === 1 ? "" : "s"}`;
