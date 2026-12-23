"use client";

import type { FacetKind, FacetOption } from "@/lib/paints/facet-availability";
import {
  COLLECTION_FILTER_OPTIONS,
  type CollectionFilter,
  type MetallicFilter,
  type SharedFacets,
} from "@/lib/paints/filter-params";
import { FAMILY_COLOURS } from "@/lib/paints/family-colours";
import { FacetGroup } from "./facet-group";
import { Segmented } from "./scheme/segmented";

export interface PaintFacetsProps {
  options: {
    brands: FacetOption[];
    ranges: FacetOption[];
    types: FacetOption[];
    formats: FacetOption[];
    binders: FacetOption[];
    families: FacetOption[];
  };
  selected: SharedFacets & { families: Set<string> };
  onToggle: (key: FacetKind, value: string) => void;
  onMetallic: (value: MetallicFilter) => void;
  onDiscontinued: (value: boolean) => void;
  /**
   * Groups to hide. Omitted keys default to shown.
   *
   * Stated explicitly rather than inferred from an empty option list: `FacetGroup`
   * renders nothing for zero options, so relying on that would make "this page has
   * no such control" indistinguishable from "the catalogue hasn't loaded yet".
   */
  show?: { family?: boolean; discontinued?: boolean };
  /**
   * The "Your paints" choice — passed only when the collection is enabled, so
   * a signed-out visitor never sees it (nor sees it flash in and out while auth
   * resolves). The value is the *effective* one, so it matches the chip.
   */
  collection?: { value: CollectionFilter; onChange: (value: CollectionFilter) => void };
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
  onToggle,
  onMetallic,
  onDiscontinued,
  show,
  collection,
}: PaintFacetsProps) {
  const showFamily = show?.family !== false;
  const showDiscontinued = show?.discontinued !== false;

  return (
    <>
      {collection ? (
        // First, because it's the coarsest cut and the one a signed-in painter
        // reaches for — "what do I already have that's close?" — before
        // narrowing by brand inside it.
        <div className="border-b border-border pb-3.5 pt-3 first:pt-0">
          <h3 className="mb-2 text-[13.5px] font-semibold">Your paints</h3>
          <Segmented
            full
            label="Your paints"
            value={collection.value}
            options={COLLECTION_CHOICES}
            onChange={collection.onChange}
          />
        </div>
      ) : null}
      {/* Brand and colour are what people filter by, so they start open; the
          rest start closed, and a closed group still shows how many are ticked. */}
      <FacetGroup
        title="Brand"
        options={options.brands}
        selected={selected.brands}
        onToggle={(v) => onToggle("brands", v)}
      />
      {showFamily ? (
        <FacetGroup
          title="Colour"
          options={options.families}
          selected={selected.families}
          onToggle={(v) => onToggle("families", v)}
          dots={FAMILY_COLOURS}
        />
      ) : null}
      <FacetGroup
        title="Type"
        options={options.types}
        selected={selected.types}
        onToggle={(v) => onToggle("types", v)}
        defaultOpen={false}
      />
      <FacetGroup
        title="Range"
        options={options.ranges}
        selected={selected.ranges}
        onToggle={(v) => onToggle("ranges", v)}
        defaultOpen={false}
      />
      <FacetGroup
        title="Format"
        options={options.formats}
        selected={selected.formats}
        onToggle={(v) => onToggle("formats", v)}
        defaultOpen={false}
      />
      <FacetGroup
        title="Binder"
        options={options.binders}
        selected={selected.binders}
        onToggle={(v) => onToggle("binders", v)}
        defaultOpen={false}
      />
      <div className="border-b border-border pb-3.5 pt-3">
        <h3 className="mb-2 text-[13.5px] font-semibold">Finish</h3>
        <Segmented
          full
          label="Finish"
          value={selected.metallic}
          options={FINISHES}
          onChange={onMetallic}
        />
      </div>
      {showDiscontinued ? (
        <label className="flex min-h-[26px] cursor-pointer items-center gap-2 px-1 pt-3 text-[13.5px]">
          <input
            type="checkbox"
            className="accent-[var(--primary)]"
            checked={selected.includeDiscontinued}
            onChange={() => onDiscontinued(!selected.includeDiscontinued)}
          />
          Include discontinued
        </label>
      ) : null}
    </>
  );
}
