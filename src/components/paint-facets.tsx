"use client";

import type { FacetKind, FacetOption } from "@/lib/paints/facet-availability";
import {
  COLLECTION_FILTER_OPTIONS,
  toggled,
  type SharedFacets,
} from "@/lib/paints/filter-params";
import { FAMILY_COLOURS } from "@/lib/paints/family-colours";
import { FacetGroup } from "./facet-group";
import { Segmented } from "./scheme/segmented";

type SelectedFacets = SharedFacets & { families: Set<string> };

interface PaintFacetsProps {
  options: Record<FacetKind, FacetOption[]>;
  selected: SelectedFacets;
  /** Called with just the facet that changed. */
  onChange: (patch: Partial<SelectedFacets>) => void;
  /**
   * Which of the optional groups to show. "Your paints" is for when the
   * collection is enabled, so a signed-out visitor never sees it (nor sees it
   * flash in and out while auth resolves).
   *
   * Stated explicitly rather than inferred from an empty option list: `FacetGroup`
   * renders nothing for zero options, so relying on that would make "this page has
   * no such control" indistinguishable from "the catalogue hasn't loaded yet".
   */
  show: { family: boolean; discontinued: boolean; collection: boolean };
}

const COLLECTION_CHOICES = COLLECTION_FILTER_OPTIONS.map(({ value, label, short }) => ({
  value,
  label: short ?? label,
  name: label,
}));

const FINISHES = [
  { value: "", label: "All" },
  { value: "only", label: "Metallic", name: "Metallic only" },
  { value: "exclude", label: "Non-metallic" },
] as const;

/**
 * The filter facets shared by the browse grid and a paint page's alternatives
 * panel: the controls that answer *which paints do you want*.
 *
 * One component so the two sidebars can't drift again — they previously disagreed
 * on the heading, on the wording of the metallic option, and on which groups
 * existed at all. Purely presentational: no URL, no `window`, no availability
 * maths. Each page keeps its own chips, Clear-all button, active count and
 * page-specific controls (browse's search and sort; the panel's Match and
 * List/Plot switch) outside this block.
 */
export function PaintFacets({
  options,
  selected,
  onChange,
  show,
}: PaintFacetsProps) {
  /** What every group of checkboxes takes. */
  const group = (kind: FacetKind) => ({
    options: options[kind],
    selected: selected[kind],
    onToggle: (value: string) => onChange({ [kind]: toggled(selected[kind], value) }),
  });

  return (
    <>
      {show.collection ? (
        // First, because it's the coarsest cut and the one a signed-in painter
        // reaches for — "what do I already have that's close?" — before
        // narrowing by brand inside it.
        <div className="border-b border-border pb-3.5 pt-3 first:pt-0">
          <h3 className="mb-2 text-[13.5px] font-semibold">Your paints</h3>
          <Segmented
            full
            label="Your paints"
            value={selected.mine}
            options={COLLECTION_CHOICES}
            onChange={(mine) => onChange({ mine })}
          />
        </div>
      ) : null}
      {/* Brand and colour are what people filter by, so they start open; the
          rest start closed, and a closed group still shows how many are ticked. */}
      <FacetGroup title="Brand" {...group("brands")} />
      {show.family ? (
        <FacetGroup title="Colour" {...group("families")} dots={FAMILY_COLOURS} />
      ) : null}
      <FacetGroup title="Type" {...group("types")} defaultOpen={false} />
      <FacetGroup title="Range" {...group("ranges")} defaultOpen={false} />
      <FacetGroup title="Format" {...group("formats")} defaultOpen={false} />
      <FacetGroup title="Binder" {...group("binders")} defaultOpen={false} />
      <div className="border-b border-border pb-3.5 pt-3">
        <h3 className="mb-2 text-[13.5px] font-semibold">Finish</h3>
        <Segmented
          full
          label="Finish"
          value={selected.metallic}
          options={FINISHES}
          onChange={(metallic) => onChange({ metallic })}
        />
      </div>
      {/* Your own discontinued paints are shown regardless, so with "Your paints"
          on the box would do nothing. */}
      {show.discontinued && !selected.mine ? (
        <label className="flex min-h-[26px] cursor-pointer items-center gap-2 px-1 pt-3 text-[13.5px]">
          <input
            type="checkbox"
            className="accent-[var(--primary)]"
            checked={selected.includeDiscontinued}
            onChange={(e) => onChange({ includeDiscontinued: e.target.checked })}
          />
          Include discontinued
        </label>
      ) : null}
    </>
  );
}
