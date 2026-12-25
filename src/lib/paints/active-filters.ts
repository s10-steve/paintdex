/**
 * The applied filters, as a flat list of removable chips.
 *
 * Filters persist across `/paints` and `/paints/[id]` and travel between them,
 * so a visitor can land on a page with four facets already ticked. The sidebar
 * shows those ticks, but the groups are collapsible and scrollable and a phone
 * keeps the whole thing behind a closed drawer — the state was reachable and
 * invisible at the same time. These chips are the summary, rendered next to
 * "Clear all" where the count already lives.
 *
 * Pure and node-testable, and shared by both pages for the same reason
 * `paint-facets.tsx` is: the two sidebars had already drifted on headings and
 * wording once, and a summary that disagrees with the controls beneath it is
 * worse than no summary.
 *
 * `sort` and `view` never appear. They say *how to present this page*, not
 * *which paints you want* — the same rule that keeps them out of
 * `BROWSE_CLEARABLE` / `SIMILAR_CLEARABLE`, so "Clear all" and the chip list
 * agree on what a filter is.
 */
import {
  DEFAULT_MATCH,
  collectionFilterLabel,
  matchOptionLabel,
  toggled,
  type BrowseParamState,
  type MatchValue,
  type SharedFacets,
  type SimilarParamState,
} from "./filter-params";
import { facetLabel, type FacetKind } from "./facet-availability";

/** The facet a chip belongs to, named as in the URL state so `withoutChip` can undo it. */
type ChipKind =
  | FacetKind
  | "mine"
  | "metallic"
  | "discontinued"
  | "search"
  | "minMatch";

export interface ActiveFilterChip {
  kind: ChipKind;
  /**
   * The facet value for the multi-select kinds. Empty for the single-valued
   * ones, which have nothing to identify.
   */
  value: string;
  /** Stable React key and test handle, e.g. `types:oil`. */
  key: string;
  /** What the chip reads. */
  label: string;
}

const chip = (kind: ChipKind, value: string, label: string): ActiveFilterChip => ({
  kind,
  value,
  key: value ? `${kind}:${value}` : kind,
  label,
});

/**
 * A chip for one value of a multi-select facet.
 *
 * The label is cased by `facetLabel`, the same helper the facet checkboxes use,
 * so a chip and the control it mirrors always read identically. Casing in JS
 * rather than with CSS is what keeps the accessible name and the visible text
 * the same string — "Remove filter: oil" beside a chip reading "Oil" is a small
 * lie, and CSS can't reach an `aria-label`.
 */
const valueChip = (kind: FacetKind, value: string): ActiveFilterChip =>
  chip(kind, value, facetLabel(kind, value));

/**
 * Every chip, in the sidebar's group order, so scanning the chips and scanning
 * the controls give the same picture: your paints → brand → colour → type →
 * range → format → binder → finish → discontinued, then the page-specific
 * control.
 *
 * Callers pass the **effective** state (`effectiveFacets`), so a `?mine=` that
 * isn't applied (signed out) gets no chip, and `disc` gets none while `mine` has
 * taken it out of effect.
 *
 * One ordered pass with `families` gated, rather than two lists spliced by
 * position — the splice was only correct while brands happened to be emitted
 * first, which is exactly the kind of coupling that survives until someone
 * reorders a group.
 */
function describeFilters(
  s: SharedFacets,
  extras: { families?: Set<string>; search?: string; minMatch?: MatchValue },
): ActiveFilterChip[] {
  const out: ActiveFilterChip[] = [];
  if (s.mine) out.push(chip("mine", "", collectionFilterLabel(s.mine)));
  for (const b of s.brands) out.push(valueChip("brands", b));
  for (const f of extras.families ?? []) out.push(valueChip("families", f));
  for (const t of s.types) out.push(valueChip("types", t));
  for (const r of s.ranges) out.push(valueChip("ranges", r));
  for (const f of s.formats) out.push(valueChip("formats", f));
  for (const b of s.binders) out.push(valueChip("binders", b));
  if (s.metallic) {
    out.push(
      chip(
        "metallic",
        "",
        s.metallic === "only" ? "Metallic only" : "Non-metallic only",
      ),
    );
  }
  // Only ever a chip when true: `includeDiscontinued: false` is the default, and
  // a chip for a default would put "Excluding discontinued" on an unfiltered
  // page. `hasSharedFacet` counts it the same way, for the same reason.
  if (s.includeDiscontinued) {
    out.push(chip("discontinued", "", "Including discontinued"));
  }
  if (extras.search) out.push(chip("search", "", `Search: ${extras.search}`));
  // Likewise a default: the panel opens at `DEFAULT_MATCH`, and its own
  // "Clear all" gate doesn't count that as an active filter either.
  if (extras.minMatch && extras.minMatch !== DEFAULT_MATCH) {
    out.push(chip("minMatch", "", `Match: ${matchOptionLabel(extras.minMatch)}`));
  }
  return out;
}

/**
 * The state with one chip's filter undone. Hand it to the page's own writer, so
 * the chips stay a second view of the filters and never a second way to set them.
 */
export function withoutChip<T extends SharedFacets & { families?: Set<string> }>(
  state: T,
  { kind, value }: ActiveFilterChip,
): T {
  switch (kind) {
    case "mine":
    case "metallic":
    case "search":
      return { ...state, [kind]: "" };
    case "discontinued":
      return { ...state, includeDiscontinued: false };
    case "minMatch":
      return { ...state, minMatch: DEFAULT_MATCH };
    default:
      return { ...state, [kind]: toggled(state[kind] ?? new Set(), value) };
  }
}

/**
 * Browse's chips. It owns the colour-family group and the search box, so both
 * get chips.
 */
export function describeBrowseFilters(s: BrowseParamState): ActiveFilterChip[] {
  return describeFilters(s, { families: s.families, search: s.search });
}

/**
 * The alternatives panel's chips. No `families` or `search`: the panel carries
 * both in the URL but applies neither, and has no control to restore them — so a
 * chip would offer to remove a filter that isn't doing anything.
 */
export function describeSimilarFilters(s: SimilarParamState): ActiveFilterChip[] {
  return describeFilters(s, { minMatch: s.minMatch });
}
