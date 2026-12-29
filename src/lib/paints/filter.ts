import { ciede2000 } from "@/lib/color";
import { rangesOf, type BrowsePaint, type PaintWithLab } from "./types";
import type { MetallicFilter, SortKey } from "./filter-params";
import { matchesFacets, type FacetSelection } from "./facet-availability";
import { brandSearchNames, formerBrand } from "./brand-aliases";

/** What `filterPaints` narrows by. Browse's URL state fits it as it stands. */
export interface PaintFilters {
  search?: string;
  brands?: Iterable<string>;
  ranges?: Iterable<string>;
  types?: Iterable<string>;
  formats?: Iterable<string>;
  binders?: Iterable<string>;
  families?: Iterable<string>;
  /** Discontinued paints are hidden unless this is true. */
  includeDiscontinued?: boolean;
  /** Restrict by metallic finish: `only` metallics, or `exclude` them. */
  metallic?: MetallicFilter;
  /**
   * Only these paint ids — the user's collection, from `collectionIds`. Members
   * are kept whether or not they're discontinued; see `effectiveFacets`.
   */
  inCollection?: ReadonlySet<string> | null;
}

/** `PaintFilters`, everything optional → the `FacetSelection` the shared predicate takes. */
function toFacetSelection(filters: PaintFilters): FacetSelection {
  return {
    brands: new Set(filters.brands ?? []),
    ranges: new Set(filters.ranges ?? []),
    types: new Set(filters.types ?? []),
    formats: new Set(filters.formats ?? []),
    binders: new Set(filters.binders ?? []),
    families: new Set(filters.families ?? []),
    includeDiscontinued: Boolean(filters.includeDiscontinued),
    metallic: filters.metallic ?? "",
    // `mine` is the URL's word for it; the predicate reads the resolved set.
    mine: "",
    inCollection: filters.inCollection ?? null,
  };
}

/** Lowercase without accents, so "mork" finds "Mörk Blue" and "mörk" does too. */
const fold = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/**
 * Split a search box's contents into lowercased words. Every token has to match
 * for a paint to qualify, which is what lets a half-remembered product name find
 * its paint: "panel line dark brown" reaches "Panel Line Accent Color: Dark
 * Brown", where a single contiguous substring test would not.
 */
function searchTokens(search?: string): string[] {
  const q = fold(search?.trim() ?? "");
  if (!q) return [];
  return q.split(/\s+/);
}

/**
 * How well a paint answers the query, for ordering matches. Higher is better;
 * the weights only have to be self-consistent, so the tests assert the resulting
 * order rather than the numbers.
 */
function scoreMatch(paint: BrowsePaint, tokens: string[], query: string): number {
  const name = fold(paint.name);
  let score = 0;

  // The whole query typed out as it appears in the name is the strongest signal,
  // and keeps the pre-token behaviour ("mephiston red" → Mephiston Red) on top.
  if (name.includes(query)) score += 20;
  if (name.startsWith(query)) score += 10;
  else if (name.startsWith(tokens[0])) score += 5;

  for (const t of tokens) {
    const at = name.indexOf(t);
    if (at === -1) continue; // matched via brand/range/code only
    score += 2;
    // A word-boundary hit ("brown" in "Dark Brown") beats one buried mid-word
    // ("brown" in "Brownish").
    if (at === 0 || !/[a-z0-9]/.test(name[at - 1])) score += 1;
  }

  return score;
}

/**
 * Filter + sort paints. Facets combine with AND across categories and OR within
 * a category, e.g. (brand=Warhammer OR Vallejo) AND (type=wash OR ink).
 * Pure and synchronous — safe to run on every keystroke over the full dataset.
 */
export function filterPaints(
  paints: BrowsePaint[],
  filters: PaintFilters,
  sort: SortKey = "name",
): BrowsePaint[] {
  const query = fold(filters.search?.trim() ?? "");
  const tokens = searchTokens(filters.search);
  // The facet half of the test is `matchesFacets`, shared with the availability
  // pass and the alternatives panel — see its doc comment for why there is
  // exactly one of these. Everything below is the part unique to browse: the
  // free-text search and the relevance ordering.
  const selection = toFacetSelection(filters);

  const result = paints.filter((p) => {
    if (!matchesFacets(p, selection)) return false;
    if (tokens.length) {
      // The former brand is searchable too — people still type "citadel".
      const hay = fold(
        `${p.name} ${p.brand} ${formerBrand(p) ?? ""} ${brandSearchNames(p.brand)} ${rangesOf(p).join(" ")} ${p.code ?? ""} ${p.oldCode ?? ""}`,
      );
      // indexOf per token, not a regex per paint — this runs over the whole
      // catalogue on every keystroke.
      for (const t of tokens) if (hay.indexOf(t) === -1) return false;
    }
    return true;
  });

  // Relevance only displaces the default (name) order: someone who explicitly
  // picked Brand or Lightness in the browse sort still gets it.
  const scores =
    tokens.length && sort === "name"
      ? new Map(result.map((p) => [p.id, scoreMatch(p, tokens, query)]))
      : null;

  result.sort((a, b) => {
    switch (sort) {
      case "brand":
        return a.brand.localeCompare(b.brand) || a.name.localeCompare(b.name);
      case "lightness":
        return a.l - b.l || a.name.localeCompare(b.name);
      default:
        if (scores) {
          const d = scores.get(b.id)! - scores.get(a.id)!;
          if (d) return d;
        }
        return a.name.localeCompare(b.name);
    }
  });

  return result;
}

export interface SimilarPaint {
  paint: PaintWithLab;
  /** CIEDE2000 distance from the target (0 = identical). */
  distance: number;
}

export interface SimilarOptions {
  limit?: number;
  /** Exclude discontinued paints from suggestions (default true). */
  excludeDiscontinued?: boolean;
}

/**
 * Rank all paints by perceptual (CIEDE2000) closeness to a target paint.
 * The target itself is always excluded.
 */
export function findSimilar(
  paints: PaintWithLab[],
  target: PaintWithLab,
  { limit = 12, excludeDiscontinued = true }: SimilarOptions = {},
): SimilarPaint[] {
  const scored: SimilarPaint[] = [];
  for (const p of paints) {
    if (p.id === target.id) continue;
    if (excludeDiscontinued && p.discontinued) continue;
    scored.push({ paint: p, distance: ciede2000(target.lab, p.lab) });
  }
  scored.sort((a, b) => a.distance - b.distance);
  return scored.slice(0, limit);
}

/**
 * Human-friendly label for a CIEDE2000 distance, for a "how close" badge.
 */
export function matchLabel(distance: number): string {
  if (distance < 1) return "Identical";
  if (distance < 2) return "Near-perfect";
  if (distance < 5) return "Very close";
  if (distance < 10) return "Close";
  if (distance < 20) return "Similar";
  return "Loose";
}
