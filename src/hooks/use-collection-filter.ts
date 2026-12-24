"use client";

import { useMemo } from "react";
import { useCollection } from "@/components/collection/collection-provider";
import { collectionIds } from "@/lib/paints/collection-filter";
import { effectiveFacets, type SharedFacets } from "@/lib/paints/filter-params";

/**
 * What's actually applied, as opposed to what the URL says: `?mine=` only takes
 * part once there's a collection to take part — see `effectiveFacets`.
 *
 * Everything that *reads* the filters (results, availability, chips, counts)
 * uses `applied`; everything that *writes* them uses the raw state, so a
 * signed-out visit never strips `mine` from the URL.
 */
export function useCollectionFilter<T extends SharedFacets>(filters: T) {
  const { enabled, phase, entries, reload } = useCollection();
  const on = phase !== "off";
  const applied = useMemo(() => effectiveFacets(filters, on), [filters, on]);
  const { mine } = applied;
  return {
    applied,
    /** The user's paint ids while the filter is in effect, else null. */
    inCollection: mine && phase === "ready" ? collectionIds(entries, mine) : null,
    pending: Boolean(mine) && phase === "loading",
    failed: Boolean(mine) && phase === "failed",
    /** Whether to offer the control at all. */
    enabled,
    reload,
  };
}
