"use client";

import { useId, useMemo, useState } from "react";
import { useSuggestionsOpen } from "@/hooks/use-suggestions-open";
import { filterPaints } from "@/lib/paints/filter";
import { makerLabel } from "@/lib/paints/maker-label";
import type { BrowsePaint } from "@/lib/paints/types";
import type { SchemePaint, SchemeRole } from "@/lib/scheme/types";

/**
 * The per-element "add a paint" form: a search box over the browse index with
 * keyboard navigation, plus a custom-colour entry for paints not in the
 * database. Added paints inherit `defaultRole` from the element's current stack.
 *
 * `LayerRow` reuses this nested inside a paint row to add a mix component, via
 * `compact`; that caller keeps the paint's own fields and discards the `role`,
 * which a mix component has no use for.
 *
 * The search is an ARIA combobox with the same invariants as the browse and
 * homepage searches (see `paint-suggestions.tsx`): `id` and `role="option"` on
 * the same element, no focusable descendants in the list, and the input's
 * arrows and Enter as the keyboard path. It was a list of plain buttons with no
 * roles, so a screen reader heard nothing while arrowing, and Tab walked onto
 * results that the input's blur then closed out from under the keypress. It
 * doesn't reuse `PaintSuggestions` itself: that carries a collection toggle
 * per row and the page-width positioning, neither of which fits a card.
 */
export function AddPaint({
  dbPaints,
  loadError,
  defaultRole: role,
  onAdd,
  compact = false,
  placeholder,
  autoFocus = false,
}: {
  dbPaints: BrowsePaint[] | null;
  loadError: boolean;
  defaultRole: SchemeRole;
  onAdd: (p: Omit<SchemePaint, "id">) => void;
  /** Row-sized padding and type, for the nested mix picker. */
  compact?: boolean;
  placeholder?: string;
  autoFocus?: boolean;
}) {
  const [query, setQuery] = useState("");
  const { open, setOpen, closeSoon } = useSuggestionsOpen();
  const [active, setActive] = useState(-1);
  const [showCustom, setShowCustom] = useState(false);
  const [customName, setCustomName] = useState("");
  const [customHex, setCustomHex] = useState("#6d4aa8");
  const listId = useId();
  const optionId = (i: number) => `${listId}-opt-${i}`;

  const loading = dbPaints === null;
  const results = useMemo(() => {
    const q = query.trim();
    if (q.length < 2 || !dbPaints) return [];
    return filterPaints(dbPaints, { search: q }).slice(0, 60);
  }, [query, dbPaints]);

  const listOpen = open && query.trim().length >= 2;

  const pick = (p: BrowsePaint) => {
    onAdd({
      name: p.name,
      brand: p.brand,
      range: p.range,
      hex: p.hex,
      ...(p.code ? { code: p.code } : {}),
      role,
    });
    setQuery("");
    setOpen(false);
    setActive(-1);
  };

  const addCustom = () => {
    onAdd({
      name: customName.trim() || "Custom colour",
      brand: "custom",
      range: "custom",
      hex: customHex.toUpperCase(),
      role,
      custom: true,
    });
    setCustomName("");
    setShowCustom(false);
  };

  return (
    <div className={`relative ${compact ? "px-0 py-1" : "px-3 pb-3 pt-1.5"}`}>
      <div className="flex items-center gap-2">
        <input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onFocus={() => setOpen(true)}
          onBlur={closeSoon}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setOpen(false);
              setActive(-1);
              return;
            }
            if (!results.length) return;
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setOpen(true);
              setActive((a) => Math.min(a + 1, results.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => Math.max(a - 1, 0));
            } else if (e.key === "Enter" && listOpen && active >= 0) {
              e.preventDefault();
              pick(results[active]);
            }
          }}
          role="combobox"
          aria-expanded={listOpen}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={listOpen && active >= 0 ? optionId(active) : undefined}
          placeholder={
            loading
              ? "Loading paint database…"
              : (placeholder ?? "Add a paint")
          }
          aria-label={compact ? "Search paints to mix in" : "Search paints to add"}
          autoFocus={autoFocus}
          className={`min-w-0 flex-1 rounded-lg border border-input bg-background outline-none focus:border-primary focus:ring-2 focus:ring-accent ${
            compact ? "px-2 py-1 text-[12.5px]" : "px-3 py-2 text-base sm:text-[13px]"
          }`}
        />
        <button
          onClick={() => setShowCustom((v) => !v)}
          title="Add a colour that isn't in the database"
          aria-expanded={showCustom}
          className={`flex-none whitespace-nowrap rounded-lg border border-border font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
            compact ? "px-2 py-1 text-[12px]" : "px-3 py-2 text-base sm:text-[13px]"
          }`}
        >
          Custom
        </button>
      </div>

      {listOpen && (
        <ul
          id={listId}
          role="listbox"
          aria-label={compact ? "Paints to mix in" : "Paints to add"}
          className={`absolute ${compact ? "inset-x-0 top-full" : "inset-x-3 top-[calc(100%-6px)]"} z-20 max-h-72 overflow-y-auto rounded-lg border border-border bg-card p-1 shadow-xl`}
        >
          {results.length === 0 ? (
            <li role="presentation" className="p-3 text-center text-[12.5px] text-muted-foreground">
              {loadError
                ? "Paint database unavailable. Use Custom to add it by hand."
                : "No match. Use Custom to add it by hand."}
            </li>
          ) : (
            results.map((p, i) => (
              <li
                key={p.id}
                id={optionId(i)}
                role="option"
                aria-selected={i === active}
                // onMouseDown (not onClick) so it fires before the input's blur closes the list.
                onMouseDown={(e) => {
                  e.preventDefault();
                  pick(p);
                }}
                onMouseEnter={() => setActive(i)}
                className={`flex w-full cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-left ${i === active ? "bg-accent" : "hover:bg-accent"}`}
              >
                <span
                  className="h-[22px] w-[22px] flex-none rounded-md ring-1 ring-inset ring-black/15"
                  style={{ background: p.hex }}
                />
                <span className="min-w-0">
                  <span className="block truncate text-[13px] font-medium">{p.name}</span>
                  <span className="block truncate text-[11.5px] text-muted-foreground">
                    {makerLabel(p)} · {p.range}
                  </span>
                </span>
                <span className="ml-auto flex-none font-mono text-[11px] text-muted-foreground">
                  {p.hex}
                </span>
              </li>
            ))
          )}
        </ul>
      )}

      {showCustom && (
        <div className="mt-2 flex items-center gap-2 rounded-lg border border-dashed border-input bg-muted p-2.5">
          <input
            type="color"
            value={customHex}
            onChange={(e) => setCustomHex(e.target.value)}
            aria-label="Pick custom colour"
            className="sv-swatch-input h-[34px] w-[34px] flex-none rounded-lg border border-input bg-card"
          />
          <input
            type="text"
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addCustom()}
            placeholder="Colour name (e.g. AK Black Purple)"
            className="min-w-0 flex-1 rounded-md border border-input bg-card px-2.5 py-1.5 text-[13px] outline-none focus:border-primary"
          />
          <button
            onClick={addCustom}
            className="flex-none rounded-md bg-primary px-3 py-1.5 text-[13px] font-medium text-primary-foreground hover:opacity-90"
          >
            Add
          </button>
        </div>
      )}
    </div>
  );
}
