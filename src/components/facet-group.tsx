"use client";

import { useState } from "react";
import { ChevronIcon } from "./scheme/icons";
// Declared alongside the availability maths that produces these; re-exported here
// because every consumer imports it next to <FacetGroup>.
export type { FacetOption } from "@/lib/paints/facet-availability";
import type { FacetOption } from "@/lib/paints/facet-availability";

interface FacetGroupProps {
  title: string;
  options: FacetOption[];
  selected: Set<string>;
  onToggle: (value: string) => void;
  /** Collapse the list behind a scroll area beyond this many options. */
  scrollAfter?: number;
  defaultOpen?: boolean;
  /** A colour dot per option value. Dotted groups are short, so they run two across. */
  dots?: Readonly<Record<string, string>>;
}

/** A collapsible group of checkbox filters for one facet. */
export function FacetGroup({
  title,
  options,
  selected,
  onToggle,
  scrollAfter = 8,
  defaultOpen = true,
  dots,
}: FacetGroupProps) {
  const [open, setOpen] = useState(defaultOpen);
  if (options.length === 0) return null;
  const scroll = options.length > scrollAfter;
  const activeCount = options.filter((o) => selected.has(o.value)).length;

  return (
    <div className="border-b border-border py-3">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-6 w-full items-center justify-between rounded text-[13.5px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-expanded={open}
      >
        <span>
          {title}
          {activeCount > 0 ? (
            <span className="ml-1.5 text-xs text-primary">
              {activeCount}
            </span>
          ) : null}
        </span>
        <ChevronIcon className={`h-3.5 w-3.5 text-muted-foreground ${open ? "" : "-rotate-90"}`} />
      </button>
      {open ? (
        <ul
          className={`mt-2 ${dots ? "grid grid-cols-2" : ""} ${
            scroll && !dots ? "max-h-72 overflow-y-auto pr-1" : ""
          }`}
        >
          {options.map((o) => (
            <li key={o.value}>
              <label className="flex cursor-pointer min-h-[26px] items-center gap-2 rounded px-1 py-0.5 text-[13.5px] hover:bg-muted">
                <input
                  type="checkbox"
                  className="accent-[var(--primary)]"
                  checked={selected.has(o.value)}
                  onChange={() => onToggle(o.value)}
                />
                {dots ? (
                  <span
                    aria-hidden
                    className="h-3 w-3 flex-none rounded-full ring-1 ring-inset ring-foreground/20"
                    style={{ background: dots[o.value] }}
                  />
                ) : null}
                {/* Not `capitalize`: the accessible name comes from this
                    label's text, and CSS can't reach it — the checkbox read
                    "oil" while showing "Oil". `facetOptions` cases the label. */}
                <span>{o.label}</span>
              </label>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
