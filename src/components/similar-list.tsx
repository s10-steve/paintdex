"use client";

import { MatchCard, type MatchItem } from "./match-card";

/**
 * One column beside the sidebar at `md`, where two would leave ~140px for a
 * name; two just below it, where the sidebar is folded away.
 */
const GRID = "grid gap-2.5 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2 xl:grid-cols-3";

/** The ΔE-ranked list of alternatives — the default view on a paint page. */
export function SimilarList({
  items,
  linkQuery,
}: {
  items: MatchItem[];
  /**
   * Query string carrying the panel's filters, so they survive the click. Built
   * by `similarLinkQuery`; `""` when nothing is filtered.
   */
  linkQuery: string;
}) {
  return (
    <ul className={GRID}>
      {items.map((item) => (
        <li key={item.id}>
          <MatchCard item={item} linkQuery={linkQuery} />
        </li>
      ))}
    </ul>
  );
}

/** Placeholder rows at the card's resting height (`min-h-[84px]`), so nothing jumps. */
export function SimilarListSkeleton({ rows = 9 }: { rows?: number }) {
  return (
    <ul className={GRID} aria-hidden="true">
      {Array.from({ length: rows }).map((_, i) => (
        <li key={i} className="h-[84px] animate-pulse rounded-xl border border-border bg-muted" />
      ))}
    </ul>
  );
}
