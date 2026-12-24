import type { ActiveFilterChip } from "@/lib/paints/active-filters";

/**
 * The applied-filter summary: one removable chip per active filter.
 *
 * Presentational, like `paint-facets.tsx` — the chips come from
 * `describeBrowseFilters` / `describeSimilarFilters` and removal goes back
 * through whichever writer the page already owns, so this adds no state and no
 * second path to the URL.
 *
 * Rendered once, above the results: that's where you look to see why they are
 * what they are, and on a phone the controls themselves are behind a button.
 */
export function ActiveFilters({
  chips,
  onRemove,
  onClear,
  className = "",
}: {
  chips: ActiveFilterChip[];
  onRemove: (chip: ActiveFilterChip) => void;
  onClear: () => void;
  className?: string;
}) {
  if (!chips.length) return null;
  return (
    <ul className={`flex flex-wrap items-center gap-1.5 ${className}`}>
      {chips.map((c) => (
        <li key={c.key}>
          <button
            type="button"
            onClick={() => onRemove(c)}
            // The label has to name the filter: "Remove" repeated a dozen times
            // down a screen reader's list of controls identifies nothing.
            aria-label={`Remove filter: ${c.label}`}
            className="inline-flex h-[26px] max-w-full items-center gap-1.5 rounded-full border border-border bg-card px-2.5 text-[12.5px] transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {/* No CSS casing: the label arrives display-ready from
                `active-filters.ts`, so this text and the `aria-label` above are
                the same string. `capitalize` would also have rewritten the
                sentences — "Metallic Only" — and mangled a user's search text. */}
            <span className="truncate">{c.label}</span>
            <span aria-hidden className="text-muted-foreground">
              ✕
            </span>
          </button>
        </li>
      ))}
      <li>
        <button
          type="button"
          onClick={onClear}
          className="h-[26px] rounded-md px-2 text-[12.5px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Clear all
        </button>
      </li>
    </ul>
  );
}
