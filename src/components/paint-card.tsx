import Link from "next/link";
import type { ReactNode } from "react";
import type { Paint } from "@/lib/paints/types";

/** Grid card linking to a paint's detail page. Usable in server or client trees. */
export function PaintCard({
  paint,
  query = "",
  action,
  detail = `${paint.brand} · ${paint.range}`,
  prefetch,
}: {
  paint: Paint;
  /**
   * Query string carrying the browse filters, so they follow the click. Passed in
   * rather than read from `window` here, which keeps this component usable in a
   * server tree.
   */
  query?: string;
  /**
   * An optional control overlaid on the swatch — in practice the
   * add-to-collection toggle.
   *
   * A slot rather than the control itself, for the same reason `query` is a
   * prop: the toggle is a client component, and importing it here would make
   * every server tree that renders a card a client tree too. The caller
   * injects it.
   *
   * It renders as a *sibling* of the `<Link>`, not inside it. The whole card is
   * one anchor, and a button nested in an anchor is invalid HTML with genuinely
   * unpredictable behaviour — the click target depends on the browser.
   */
  action?: ReactNode;
  /** The line under the name. A range's own page has no need to repeat the range. */
  detail?: string;
  /** `false` where hundreds of cards share a page. */
  prefetch?: false;
}) {
  const tags = [paint.metallic && "Metallic", paint.discontinued && "Discontinued"].filter(
    Boolean,
  );
  return (
    // The action overlays by grid stacking rather than `position: absolute`:
    // one cell, both children in it. Same shape as `match-card`.
    // `group/card` is what the action's `reveal` waits for.
    <div className="group/card grid">
      <Link
        href={`/paints/${paint.id}${query}`}
        prefetch={prefetch}
        className="col-start-1 row-start-1 flex min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-card shadow-sm transition-colors hover:border-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span
          className="flex h-[104px] flex-wrap content-end gap-1 p-2"
          style={{ backgroundColor: paint.hex }}
        >
          {tags.map((t) => (
            // On the swatch, so it needs its own backing whatever the colour.
            <span
              key={String(t)}
              className="rounded-[5px] bg-black/65 px-1.5 text-[11px] leading-5 text-white"
            >
              {t}
            </span>
          ))}
        </span>
        <span className="block px-3 pb-3 pt-2.5">
          <span className="line-clamp-2 text-sm font-medium leading-snug">{paint.name}</span>
          <span className="block truncate text-xs text-muted-foreground">{detail}</span>
        </span>
      </Link>
      {action ? (
        <div className="col-start-1 row-start-1 self-start justify-self-end p-1.5">{action}</div>
      ) : null}
    </div>
  );
}
