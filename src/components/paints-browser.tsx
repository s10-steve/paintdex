"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { filterPaints } from "@/lib/paints/filter";
import {
  PAINT_BINDERS,
  PAINT_FORMATS,
  type BrowsePaint,
  type PaintBinder,
  type PaintFormat,
  type PaintType,
} from "@/lib/paints/types";
import {
  BROWSE_CLEARABLE,
  FILTER_PARAMS,
  travelQuery,
  SORT_KEYS,
  clearParams,
  collectionFilterLabel,
  effectiveFacets,
  readBrowseParams,
  sanitiseSharedFacets,
  writeBrowseParams,
  type BrowseParamState,
  type SortKey,
} from "@/lib/paints/filter-params";
import {
  type FacetKind,
  computeAvailability,
  facetOptions,
} from "@/lib/paints/facet-availability";
import {
  describeBrowseFilters,
  type ActiveFilterChip,
} from "@/lib/paints/active-filters";
import { collectionIds } from "@/lib/paints/collection-filter";
import { useBrowseIndex } from "@/hooks/use-browse-index";
import { useCollection } from "./collection/collection-provider";
import { useModalDialog } from "@/hooks/use-modal-dialog";
import { ActiveFilters } from "./active-filters";
import { PaintSearchBox } from "./paint-search-box";
import { PaintCard } from "./paint-card";
import { CollectionToggle } from "./collection/collection-toggle";
import { PaintFacets } from "./paint-facets";
import { BAR_BUTTON, BAR_SELECT } from "./controls";

const PAGE = 60;

/** Labels for `SORT_KEYS`, which is the validated vocabulary. */
const SORT_LABELS: Record<SortKey, string> = {
  name: "Sort: name",
  brand: "Sort: brand",
  lightness: "Sort: lightness",
};

/** Derive the full facet lists (every present value) from the loaded dataset. */
interface PaintsBrowserProps {
  /**
   * The facet universe, from the build-time catalogue.
   *
   * Passed in rather than derived from the fetched index so the sidebar renders
   * on the first paint instead of appearing once ~1MB of JSON lands — and so the
   * option sets match the paint page's, which has always taken them as props.
   * `computeAvailability` then narrows them once the index arrives.
   */
  brands: string[];
  ranges: string[];
  types: string[];
  families: string[];
}

export function PaintsBrowser({
  brands,
  ranges,
  types,
  families,
}: PaintsBrowserProps) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();

  // The dataset is fetched from the static asset once on mount.
  const { paints, loadError, loading } = useBrowseIndex();

  // Filter state is **derived** from the URL every render, never copied into
  // state. That is what keeps Back/Forward working: this component never
  // remounts, so a mount-effect read (the pattern the alternatives panel uses,
  // where a paint-to-paint navigation does remount it) would leave popstate
  // changing the URL with nothing re-reading it.
  const filters = useMemo(() => {
    const fromUrl = readBrowseParams(searchParams);
    // Drop a brand or range that has left the catalogue. Without this it is an
    // invisible active filter: no checkbox renders for it, so the grid is empty
    // with nothing to untick.
    return sanitiseSharedFacets(fromUrl, { brands, ranges });
  }, [searchParams, brands, ranges]);

  /**
   * What's applied, as opposed to what the URL says: `?mine=` takes part only
   * once there's a collection to take part — see `effectiveFacets`. Reads (the
   * grid, availability, chips, the count) use this; writes (`commit`, the heal
   * effect) keep using `filters`, so a signed-out visit never strips `mine`
   * from the URL and signing in puts it straight into effect.
   */
  const collection = useCollection();
  const collectionOn = collection.phase !== "off";
  const applied = useMemo(() => effectiveFacets(filters, collectionOn), [filters, collectionOn]);
  const inCollection =
    applied.mine && collection.phase === "ready"
      ? collectionIds(collection.entries, applied.mine)
      : null;
  const collectionPending = !!applied.mine && collection.phase === "loading";
  const collectionFailed = !!applied.mine && collection.phase === "failed";

  const { metallic, includeDiscontinued, sort } = applied;
  const q = filters.search;

  // Local search text so typing stays snappy; committed to the URL (debounced).
  const [searchText, setSearchText] = useState(q);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Mirrors "a search debounce is in flight" into state, for the resync below. */
  const [searchPending, setSearchPending] = useState(false);

  const cancelSearchTimer = () => {
    if (searchTimer.current) {
      clearTimeout(searchTimer.current);
      searchTimer.current = null;
    }
  };

  const gotoPaint = (p: BrowsePaint) => {
    cancelSearchTimer();
    setSearchPending(false);
    // Carry the *live* search text rather than the debounced `q`: the query that
    // found this paint is the one worth having when you come back.
    router.push(
      `/paints/${p.id}${travelQuery(
        searchParams,
        new URLSearchParams({ [FILTER_PARAMS.q]: searchText.trim() }),
      )}`,
    );
  };

  // Keep the latest params in a ref so the debounced commit builds from current
  // state rather than the params captured when the timer was scheduled —
  // otherwise a facet toggled mid-debounce would be dropped.
  const searchParamsRef = useRef(searchParams);
  useEffect(() => {
    searchParamsRef.current = searchParams;
  }, [searchParams]);

  const applyParams = (params: URLSearchParams) => {
    const qs = params.toString();
    // Update the URL through the History API rather than router.replace. On
    // this statically-generated page, router.replace is a no-op when the page
    // was hard-loaded with query params (e.g. arriving from the homepage search
    // form at /paints?q=…), which left filters and search stuck. pushState/
    // replaceState integrate with the App Router and reliably sync
    // useSearchParams, so the results update as expected.
    window.history.replaceState(null, "", qs ? `${pathname}?${qs}` : pathname);
  };

  /**
   * The one place filter state reaches the URL.
   *
   * Writing the whole state back through `writeBrowseParams` keeps `q` exactly as
   * it already was (it comes from `filters.search`, the committed value), so this
   * never disturbs an in-flight search debounce — while guaranteeing every facet
   * is serialised the same way the paint page serialises it.
   */
  const commit = (mut: (prev: BrowseParamState) => BrowseParamState) => {
    // The ref, not `searchParams` — which lags a `replaceState` by a render.
    // With the prop, a facet toggled in the gap between a search debounce
    // firing and React re-rendering rebuilt `q` from the pre-debounce
    // `filters.search` and wiped the search that had just been committed. That
    // is the mirror image of the bug this ref was added to fix.
    applyParams(writeBrowseParams(searchParamsRef.current, mut(filters)));
  };

  /** Toggle one value in a multi-select facet. */
  const toggleFacet =
    (key: FacetKind) => (value: string) =>
      commit((prev) => {
        const next = new Set(prev[key]);
        if (next.has(value)) next.delete(value);
        else next.add(value);
        return { ...prev, [key]: next };
      });

  const onSearchChange = (value: string) => {
    setSearchText(value);
    cancelSearchTimer();
    setSearchPending(true);
    searchTimer.current = setTimeout(() => {
      searchTimer.current = null;
      // Cleared before the write, so the render that picks up the new `q` sees
      // no pending search and lets the resync below adopt it.
      setSearchPending(false);
      const params = new URLSearchParams(searchParamsRef.current.toString());
      if (value) params.set(FILTER_PARAMS.q, value);
      else params.delete(FILTER_PARAMS.q);
      applyParams(params);
    }, 200);
  };

  // Clear any pending debounce on unmount.
  useEffect(() => () => cancelSearchTimer(), []);

  /**
   * Keep the box in step with the URL.
   *
   * `useState(q)` seeds it once and nothing put a later `q` back, so the search
   * box was the one control on this page not derived from the URL — the rule
   * the file's header comment says keeps Back/Forward working. Two ways it
   * drifted: the heal effect can rewrite `q` (`writeBrowseParams` trims it), and
   * Back after `gotoPaint` can land on a different one. Either left the input
   * showing text the grid wasn't filtering by.
   *
   * Skipped while a debounce is pending, or this would fight the typing that
   * hasn't reached the URL yet. That flag is state rather than the timer ref
   * because a ref can't be read during render. Set-during-render, as with
   * `visible` below.
   */
  const [syncedQ, setSyncedQ] = useState(q);
  if (q !== syncedQ) {
    setSyncedQ(q);
    if (!searchPending) setSearchText(q);
  }

  // Heal a non-canonical URL: a brand or range that has left the catalogue, an
  // insertion-order facet list, a `disc=0` that means nothing. Without this the
  // address bar advertises filters that aren't applied, and a re-shared link
  // passes the dead param on. Converges in one pass — writing the state back is
  // idempotent once the URL is canonical, so this cannot loop.
  useEffect(() => {
    const healed = writeBrowseParams(searchParams, filters);
    if (healed.toString() !== searchParams.toString()) applyParams(healed);
    // `applyParams` closes over `pathname` only, which is stable for this page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, filters]);

  const clearAll = () => {
    cancelSearchTimer();
    setSearchPending(false);
    setSearchText("");
    // Clear the controls in front of you, preserve everything else. Notably this
    // now keeps `sort` — which was always excluded from the active-filter count,
    // yet was being wiped — along with any `match`/`view` carried in from a paint
    // page and any param another feature owns.
    applyParams(clearParams(searchParams, BROWSE_CLEARABLE));
  };

  // Memoised on the two things it actually depends on. Unmemoised, a full pass
  // over ~4,900 records plus a `localeCompare` sort re-ran on *every* render —
  // including every keystroke in the search box (twice, since `suggestions`
  // filters too), every suggestion highlight, every "Show more", and every
  // drawer toggle. `filters` is already memoised on the params, so this only
  // recomputes when the query or the dataset genuinely changes.
  const results = useMemo(
    () =>
      filterPaints(
        paints ?? [],
        {
          search: q,
          brands: [...applied.brands],
          ranges: [...applied.ranges],
          types: [...applied.types] as PaintType[],
          formats: [...applied.formats] as PaintFormat[],
          binders: [...applied.binders] as PaintBinder[],
          families: [...applied.families],
          includeDiscontinued,
          // PaintFilters wants the finish absent rather than empty.
          metallic: metallic || undefined,
          inCollection,
        },
        sort,
      ),
    [paints, q, applied, includeDiscontinued, metallic, sort, inCollection],
  );

  // Incremental rendering; reset to the first page whenever the query changes.
  // (Set-during-render is React's recommended alternative to a reset effect.)
  const filterKey = searchParams.toString();
  const [visible, setVisible] = useState(PAGE);
  const [prevKey, setPrevKey] = useState(filterKey);
  if (filterKey !== prevKey) {
    setPrevKey(filterKey);
    setVisible(PAGE);
  }

  // Which options still yield results given the *other* active filters, so e.g.
  // picking Vallejo drops Citadel-only types and ranges. Null until the dataset
  // lands, which prunes nothing — the sidebar renders in full from the props
  // immediately and only narrows once it can.
  const available = useMemo(
    () => (paints ? computeAvailability(paints, { ...applied, inCollection }) : null),
    [paints, applied, inCollection],
  );

  const brandOptions = facetOptions(brands, available?.brands ?? null, applied.brands, "brands");
  const familyOptions = facetOptions(families, available?.families ?? null, applied.families, "families");
  const typeOptions = facetOptions(types, available?.types ?? null, applied.types, "types");
  const formatOptions = facetOptions(PAINT_FORMATS, available?.formats ?? null, applied.formats, "formats");
  const binderOptions = facetOptions(PAINT_BINDERS, available?.binders ?? null, applied.binders, "binders");
  const rangeOptions = facetOptions(ranges, available?.ranges ?? null, applied.ranges, "ranges");

  /**
   * Undo one chip. Every branch goes through a writer that already exists, so
   * the summary is a second *view* of the filter state, never a second way to
   * write it.
   */
  const chips = describeBrowseFilters(applied);
  const removeChip = (c: ActiveFilterChip) => {
    switch (c.kind) {
      case "mine":
        commit((prev) => ({ ...prev, mine: "" }));
        break;
      case "brands":
      case "ranges":
      case "types":
      case "formats":
      case "binders":
      case "families":
        toggleFacet(c.kind)(c.value);
        break;
      case "metallic":
        commit((prev) => ({ ...prev, metallic: "" }));
        break;
      case "discontinued":
        commit((prev) => ({ ...prev, includeDiscontinued: false }));
        break;
      case "search":
        // Same steps `clearAll` takes: the input is uncontrolled by the URL
        // between debounces, so dropping `q` alone would leave the typed text
        // sitting in the box and the pending timer about to put it back.
        cancelSearchTimer();
        setSearchPending(false);
        setSearchText("");
        commit((prev) => ({ ...prev, search: "" }));
        break;
      // The panel's ΔE cutoff has no control on this page, so it can't be a chip
      // here. `describeBrowseFilters` never emits one.
      case "minMatch":
        break;
    }
  };

  // The chip list's length rather than a separate tally, so the badge, the
  // chips and the Clear-all gate can't disagree about what's applied.
  const activeFilterCount = chips.length;

  /**
   * The query every card link carries, so browse's filters follow the click. Built
   * from the allow-list rather than the whole query string, so tracking params and
   * other features' params don't propagate through internal navigation.
   */
  const outgoingQuery = travelQuery(searchParams);

  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const sidebar = (
    <div>
      <PaintFacets
        options={{
          brands: brandOptions,
          ranges: rangeOptions,
          types: typeOptions,
          formats: formatOptions,
          binders: binderOptions,
          families: familyOptions,
        }}
        selected={applied}
        onToggle={(key, value) => toggleFacet(key)(value)}
        onMetallic={(value) => commit((prev) => ({ ...prev, metallic: value }))}
        onDiscontinued={(value) =>
          commit((prev) => ({ ...prev, includeDiscontinued: value }))
        }
        // Hidden while "only paints I own" is on: your discontinued paints are
        // shown regardless, so the box would do nothing.
        show={{ discontinued: !applied.mine }}
        collection={
          collection.enabled
            ? {
                value: applied.mine,
                onChange: (value) => commit((prev) => ({ ...prev, mine: value })),
              }
            : undefined
        }
      />
    </div>
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <div className="grid gap-8 md:grid-cols-[216px_minmax(0,1fr)]">
        <aside aria-label="Filters" className="hidden md:block">
          {sidebar}
        </aside>

        <div className="min-w-0">
          <div className="mb-3 flex flex-wrap gap-2">
            <PaintSearchBox
              value={searchText}
              onChange={onSearchChange}
              onPick={gotoPaint}
              paints={paints}
              loadError={loadError}
            />
            <button
              type="button"
              onClick={() => setMobileFiltersOpen((o) => !o)}
              className={`${BAR_BUTTON} md:hidden`}
              aria-expanded={mobileFiltersOpen}
            >
              Filters{" "}
              {activeFilterCount > 0 ? (
                <span className="text-primary">{activeFilterCount}</span>
              ) : null}
            </button>
            <select
              aria-label="Sort"
              value={sort}
              onChange={(e) =>
                commit((prev) => ({ ...prev, sort: e.target.value as SortKey }))
              }
              className={BAR_SELECT}
            >
              {SORT_KEYS.map((key) => (
                <option key={key} value={key}>
                  {SORT_LABELS[key]}
                </option>
              ))}
            </select>
          </div>

          <div className="mb-3.5 flex flex-wrap items-center gap-x-3.5 gap-y-2">
            <p className="text-[13px] text-muted-foreground" aria-live="polite">
              {loading || collectionPending
                ? "Loading paints…"
                : `${results.length.toLocaleString()} paint${
                    results.length === 1 ? "" : "s"
                  }`}
            </p>
            <ActiveFilters chips={chips} onRemove={removeChip} onClear={clearAll} />
          </div>

          {loading || collectionPending ? (
            <div
              className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4"
              aria-hidden="true"
            >
              {Array.from({ length: 12 }).map((_, i) => (
                <div
                  key={i}
                  className="h-[164px] animate-pulse rounded-xl border border-border bg-muted"
                />
              ))}
            </div>
          ) : loadError ? (
            <div className="rounded-lg border border-dashed border-border p-10 text-center text-muted-foreground">
              <p className="font-medium text-foreground">
                Couldn’t load the paint database
              </p>
              <p className="mt-1 text-sm">
                Check your connection and try refreshing the page.
              </p>
            </div>
          ) : collectionFailed ? (
            <div className="rounded-lg border border-dashed border-border p-10 text-center text-muted-foreground">
              <p className="font-medium text-foreground">Couldn’t load your paints</p>
              <p className="mt-1 text-sm">
                Remove the “{collectionFilterLabel(applied.mine)}” filter to browse
                everything, or try again.
              </p>
              <button
                type="button"
                onClick={() => void collection.reload()}
                className="mt-4 rounded-md border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-muted"
              >
                Try again
              </button>
            </div>
          ) : results.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border p-10 text-center text-muted-foreground">
              <p className="font-medium text-foreground">
                {applied.mine ? "None of your paints match" : "No paints found"}
              </p>
              <p className="mt-1 text-sm">
                Try clearing some filters or a different search term.
              </p>
              {activeFilterCount > 0 ? (
                <button
                  type="button"
                  onClick={clearAll}
                  className="mt-4 rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground"
                >
                  Clear all filters
                </button>
              ) : null}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {results.slice(0, visible).map((p) => (
                  <PaintCard
                    key={p.id}
                    paint={p}
                    query={outgoingQuery}
                    action={<CollectionToggle paintId={p.id} paintName={p.name} reveal />}
                  />
                ))}
              </div>
              {visible < results.length ? (
                <div className="mt-6 text-center">
                  <button
                    type="button"
                    onClick={() => setVisible((v) => v + PAGE)}
                    className={BAR_BUTTON}
                  >
                    Show more
                  </button>
                </div>
              ) : null}
            </>
          )}
        </div>
      </div>

      {/* Mobile filter drawer */}
      {mobileFiltersOpen ? (
        <MobileFilterDrawer onClear={chips.length > 0 ? clearAll : undefined} onClose={() => setMobileFiltersOpen(false)}>
          {sidebar}
        </MobileFilterDrawer>
      ) : null}
    </div>
  );
}

/**
 * The filter sidebar as an overlay, for narrow screens.
 *
 * A real dialog: it is `fixed inset-0` over the page with a scrim, and used to
 * have none of the behaviour that implies — no `role`, no `aria-modal`, no
 * focus trap, no Escape, no focus restore. A keyboard user tabbed straight out
 * of the drawer into the grid behind the scrim, which is both invisible and
 * unreachable-looking.
 *
 * (The alternatives panel's mobile filters are deliberately *not* this: they
 * expand inline in the flow rather than overlaying the page, so a disclosure
 * with `aria-expanded` is the right pattern there and it already uses it.)
 */
function MobileFilterDrawer({
  onClose,
  onClear,
  children,
}: {
  onClose: () => void;
  /** Absent with nothing to clear. The chips' own Clear all is behind this drawer. */
  onClear?: () => void;
  children: React.ReactNode;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useModalDialog({ onClose, initialFocus: closeRef });

  // Latest `onClose` without re-subscribing: the parent passes an inline arrow.
  // Same reason `useModalDialog` keeps its handlers in a ref.
  const closeHandler = useRef(onClose);
  useEffect(() => {
    closeHandler.current = onClose;
  }, [onClose]);

  // Close when the viewport crosses `md`.
  //
  // The mount is state but the visibility is CSS (`md:hidden` below), so
  // widening past the breakpoint used to leave the drawer mounted and
  // `display: none` — still holding `useModalDialog`'s `overflow: hidden` on
  // `<body>`, with nothing on screen to release it. The `Filters` button that
  // would close it is `md:hidden` too, so the page simply could not be
  // scrolled. (Escape still worked, its listener being on `window`, but nothing
  // said so.) The rule this restores: one system decides whether the drawer is
  // here, not two.
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    if (mq.matches) {
      closeHandler.current();
      return;
    }
    const update = () => {
      if (mq.matches) closeHandler.current();
    };
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  return (
    <div className="fixed inset-0 z-40 md:hidden">
      <div
        className="absolute inset-0 bg-black/50"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Filters"
        className="absolute right-0 top-0 h-full w-80 max-w-[85%] overflow-y-auto border-l border-border bg-background p-4 shadow-xl"
      >
        <div className="mb-2 flex items-center justify-between">
          <span className="mr-auto font-semibold">Filters</span>
          {onClear ? (
            <button
              type="button"
              onClick={() => {
                // Unmounts itself once the filters are gone, so hand focus on.
                closeRef.current?.focus();
                onClear();
              }}
              className="mr-1 rounded-md px-3 py-1 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              Clear all
            </button>
          ) : null}
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="rounded-md border border-border px-3 py-1 text-sm"
          >
            Done
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
