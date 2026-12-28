"use client";

import Link from "next/link";
import { MatchBadge } from "./match-badge";
import { CollectionToggle } from "./collection/collection-toggle";
import { useCollection } from "./collection/collection-provider";

/** The minimal shape an alternative renders from (precomputed or recomputed). */
export interface MatchItem {
  id: string;
  hex: string;
  name: string;
  brand: string;
  range: string;
  distance: number;
}

/**
 * One alternative: the list's card, and the plot's detail panel.
 *
 * The toggle overlays the card, in the same grid cell as the link, rather than
 * sitting beside it: as a flex sibling it took ~64px out of every name. It's a
 * sibling of the anchor rather than inside it for `PaintCard`'s reason.
 *
 * It only shows on hover, so the name gives up space for just what's on screen
 * at rest: one button when the paint is in a list, both where nothing can hover.
 */
export function MatchCard({
  item,
  linkQuery,
  difference,
}: {
  item: MatchItem;
  linkQuery: string;
  /** How it differs from the paint on the page: "slightly lighter". */
  difference?: string;
}) {
  const { enabled, statusOf } = useCollection();
  const clear = !enabled
    ? ""
    : `${statusOf(item.id) ? "pr-6" : ""} [@media(hover:none)]:pr-14`;
  return (
    <div className="group/card grid h-full min-h-[84px]">
      <Link
        href={`/paints/${item.id}${linkQuery}`}
        className="col-start-1 row-start-1 flex min-w-0 items-center gap-3 rounded-xl border border-border bg-card p-2.5 shadow-sm transition-colors hover:border-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span
          className="h-12 w-12 flex-none rounded-lg ring-1 ring-inset ring-foreground/15"
          style={{ backgroundColor: item.hex }}
          aria-hidden="true"
        />
        <span className="min-w-0 flex-1">
          <span
            className={`line-clamp-2 text-sm font-medium leading-snug [overflow-wrap:anywhere] ${clear}`}
          >
            {item.name}
          </span>
          <span className="block truncate text-xs text-muted-foreground">
            {item.brand} · {item.range}
          </span>
          <span className="flex min-w-0 items-baseline gap-1 text-xs text-muted-foreground">
            <MatchBadge distance={item.distance} />
            {difference ? <span className="truncate">· {difference}</span> : null}
          </span>
        </span>
      </Link>
      <div className="col-start-1 row-start-1 self-start justify-self-end p-1.5">
        <CollectionToggle paintId={item.id} paintName={item.name} size="sm" reveal />
      </div>
    </div>
  );
}
