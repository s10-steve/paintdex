"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { hexToLab, labToLch } from "@/lib/color";
import {
  pickScatterAxis,
  type ScatterAxis,
  type ScatterCandidate,
} from "@/lib/paints/scatter";
import {
  MATCH_OPTIONS,
  SIMILAR_CLEARABLE,
  clearParams,
  collectionFilterLabel,
  emptySimilarParams,
  hasSharedFacet,
  isDefaultSimilarParams,
  matchCutoff,
  readSimilarParams,
  sanitiseSharedFacets,
  similarLinkQuery,
  writeSimilarParams,
  type MatchValue,
  type SimilarParamState,
  type SimilarView,
} from "@/lib/paints/filter-params";
import { allFacetOptions } from "@/lib/paints/facet-availability";
import { describeSimilarFilters, withoutChip } from "@/lib/paints/active-filters";
import { replaceQuery } from "@/lib/url";
import { useCollectionFilter } from "@/hooks/use-collection-filter";
import { useSimilarCandidates, toMatchItem, NO_FAMILIES } from "@/hooks/use-similar-candidates";
import { PAINT_BINDERS, PAINT_FORMATS, type Paint, type PaintType } from "@/lib/paints/types";
import { ActiveFilters } from "./active-filters";
import { BAR_BUTTON, BAR_SELECT } from "./controls";
import { PaintFacets } from "./paint-facets";
import { Segmented } from "./scheme/segmented";
import type { MatchItem } from "./match-card";
import { SimilarList, SimilarListSkeleton } from "./similar-list";
import { SimilarPlot } from "./similar-plot";

export interface SimilarItem {
  paint: Paint;
  distance: number;
}

interface SimilarColoursProps {
  /** The paint these matches are for (used to re-rank when filtering). */
  target: Paint;
  /** Closest matches across all brands (precomputed, unfiltered default view). */
  all: SimilarItem[];
  /** Brands available to filter by (whole catalogue). */
  brands: string[];
  /** Paint types present in the catalogue. */
  types: PaintType[];
  /** Product ranges present in the catalogue. */
  ranges: string[];
}

/**
 * Stable empty array for the plot's `candidates` prop. A fresh `[]` literal is a
 * new identity every render, which would invalidate `SimilarPlot`'s O(n²) layout
 * memo — unreachable today because `awaitingData` gates this branch, but one
 * condition away from being a real stall.
 */
const NO_CANDIDATES: ScatterCandidate[] = [];

const VIEWS = [
  { value: "list", label: "List" },
  { value: "plot", label: "Plot" },
] as const;

export function SimilarColours({
  target,
  all,
  brands,
  types,
  ranges,
}: SimilarColoursProps) {
  /**
   * Filter state, held as one object because it is also the URL's contents: the
   * facets, the ΔE cutoff and the view all serialise together, and splitting them
   * across separate `useState`s let the URL and the panel drift apart.
   *
   * Always starts at the defaults so the statically-generated HTML and the first
   * client render agree; the mount effect below adopts whatever the URL carries.
   */
  const [filters, setFilters] = useState<SimilarParamState>(emptySimilarParams);
  const [mobileOpen, setMobileOpen] = useState(false);
  const filtersId = useId();
  const matchId = useId();
  /** Null = follow the reference paint's chroma; set = the user chose. */
  const [axisChoice, setAxisChoice] = useState<ScatterAxis | null>(null);
  /**
   * The params this page arrived with, captured once at mount.
   *
   * Needed so outgoing links carry the browse-only params the panel holds but
   * never applies (`q`, `family`, `sort`) — otherwise a trip back to browse after
   * clicking through would have lost them. Null until mount, which is what keeps
   * the prerendered hrefs clean; the panel never writes these params, so a single
   * capture stays accurate.
   */
  const [liveParams, setLiveParams] = useState<URLSearchParams | null>(null);

  const { applied, inCollection, pending, failed, enabled, reload } =
    useCollectionFilter(filters);
  const { minMatch, view } = applied;

  const targetLab = useMemo(() => hexToLab(target.hex), [target.hex]);
  const targetChroma = useMemo(() => labToLch(targetLab).c, [targetLab]);
  const axis = axisChoice ?? pickScatterAxis(targetChroma);

  // Adopt the filters the URL carries. Read from `window.location` rather than
  // `useSearchParams`, which would force a Suspense boundary onto this
  // statically-generated page.
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    // The initial state has to match the prerendered HTML, so the URL can only be
    // honoured after hydration — same reason the scheme hooks gate on `mounted`.
    // This runs again on every paint-to-paint navigation, which is what makes a
    // filter survive clicking through: the links carry it and this picks it up.
    //
    // Rejected: a <Suspense> boundary plus `useSearchParams`, which would give a
    // filtered *first* render. It would also push the whole alternatives section
    // out of the prerendered HTML on all 4,961 pages — costing every visitor the
    // documented instant, fetch-free first render, and the crawlable ΔE list with
    // it — to spare one frame for the few arriving with params.
    const params = new URLSearchParams(window.location.search);
    setLiveParams(params);
    const raw = readSimilarParams(params);
    const fromUrl = sanitiseSharedFacets(raw, { brands, ranges });
    // Skip the write entirely for a param-free page, which is nearly all of them:
    // that path then renders exactly as it did before filters were shareable.
    if (!isDefaultSimilarParams(fromUrl)) setFilters(fromUrl);

    // Heal the URL when sanitising dropped something — a brand that has left the
    // catalogue, say. Without this the address bar keeps advertising a filter that
    // isn't applied and that the outgoing links don't carry, so re-sharing the
    // page would pass on a dead param.
    const healed = writeSimilarParams(params, fromUrl);
    if (healed.toString() !== params.toString()) replaceQuery(healed);
    /* eslint-enable react-hooks/set-state-in-effect */
    // Mount-only. `brands`/`ranges` come from the static build and never change
    // for a given paint page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /**
   * The single place filter state reaches the URL. Every control goes through it,
   * so the address bar can never disagree with the sidebar.
   *
   * Replace rather than push so ticking four facets doesn't cost four Back
   * presses; moving between paints still pushes history, because that's a real
   * <Link>.
   */
  const commit = (patch: Partial<SimilarParamState>) => {
    const next = { ...filters, ...patch };
    setFilters(next);
    replaceQuery(writeSimilarParams(new URLSearchParams(window.location.search), next));
  };

  /** Query string appended to every match's href so the filters follow the click. */
  const linkQuery = similarLinkQuery(filters, liveParams ?? undefined);

  // Facet filters drive the re-rank; the match cutoff is a cheap post-filter on
  // distance, so it never triggers a fetch/re-rank.
  const anyFilter = hasSharedFacet(applied);
  const cutoff = matchCutoff(minMatch);

  // The three derivations of "which paints count" — sidebar availability, the
  // re-ranked ΔE list, and the plot's own candidate set — live in their own hook.
  const { loadError, availability, computed, plotCandidates, awaitingData } =
    useSimilarCandidates({
      target,
      targetLab,
      filters: applied,
      cutoff,
      anyFilter,
      inCollection,
      collectionPending: pending,
    });

  const items: MatchItem[] = useMemo(
    () =>
      (anyFilter ? (computed ?? []) : all.map(toMatchItem)).filter(
        (i) => i.distance < cutoff,
      ),
    [anyFilter, computed, all, cutoff],
  );

  const chips = describeSimilarFilters(applied);

  /**
   * Clear the controls in front of you, preserve everything else.
   *
   * Clears the URL too, or the filters would keep following you. It goes through
   * the same `SIMILAR_CLEARABLE` key list browse uses, rather than writing an
   * empty state: one documented rule, one mechanism. `view` survives because it
   * isn't in the list — exactly how `sort` survives on browse — and so does an
   * inbound `q`/`family` the panel gives the user no way to restore.
   */
  const clearAll = () => {
    const cleared = clearParams(
      new URLSearchParams(window.location.search),
      SIMILAR_CLEARABLE,
    );
    setFilters(readSimilarParams(cleared));
    replaceQuery(cleared);
  };

  const selected = { ...applied, families: NO_FAMILIES };
  // One copy, which a phone's Filters button shows and hides in place — unlike
  // browse, whose drawer mounts a second one.
  const sidebar = (
    <aside
      id={filtersId}
      aria-label="Filters"
      className={mobileOpen ? undefined : "hidden md:block"}
    >
      <div className="border-b border-border pb-3.5">
        <label htmlFor={matchId} className="mb-2 block text-[13.5px] font-semibold">
          Match
        </label>
        <select
          id={matchId}
          value={minMatch}
          onChange={(e) => commit({ minMatch: e.target.value as MatchValue })}
          className={`${BAR_SELECT} w-full`}
        >
          {MATCH_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
      <PaintFacets
        options={allFacetOptions(
          { brands, ranges, types, formats: PAINT_FORMATS, binders: PAINT_BINDERS, families: [] },
          availability,
          selected,
        )}
        selected={selected}
        onChange={commit}
        show={{ family: false, discontinued: true, collection: enabled }}
      />
    </aside>
  );

  return (
    <section aria-labelledby="similar-heading">
      <div className="mb-3.5 flex items-center gap-2.5">
        <h2 id="similar-heading" className="mr-auto text-lg font-semibold tracking-tight">
          Alternatives
        </h2>
        <button
          type="button"
          onClick={() => setMobileOpen((o) => !o)}
          className={`${BAR_BUTTON} md:hidden`}
          aria-expanded={mobileOpen}
          aria-controls={filtersId}
        >
          Filters{" "}
          {chips.length > 0 ? <span className="text-primary">{chips.length}</span> : null}
        </button>
        <Segmented<SimilarView>
          label="View"
          value={view}
          options={VIEWS}
          onChange={(next) => commit({ view: next })}
        />
      </div>

      <div className="grid gap-x-8 gap-y-5 md:grid-cols-[216px_minmax(0,1fr)]">
        {sidebar}

        <div className="min-w-0">
          <ActiveFilters
            chips={chips}
            onRemove={(chip) => commit(withoutChip(filters, chip))}
            onClear={clearAll}
            className="mb-3.5"
          />
          {failed ? (
            <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
              <p>
                Couldn’t load your paints to filter by them. Remove the “
                {collectionFilterLabel(applied.mine)}” filter to see every
                alternative, or try again.
              </p>
              <button
                type="button"
                onClick={() => void reload()}
                className="mt-3 rounded-md border border-border px-3 py-1.5 font-medium text-foreground hover:bg-muted"
              >
                Try again
              </button>
            </div>
          ) : loadError && (anyFilter || view === "plot") ? (
            <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
              Couldn’t load the paint database to{" "}
              {view === "plot" ? "build the plot" : "filter"}. Try refreshing the
              page.
            </div>
          ) : awaitingData ? (
            <SimilarListSkeleton />
          ) : view === "plot" ? (
            <SimilarPlot
              linkQuery={linkQuery}
              targetName={target.name}
              targetHex={target.hex}
              targetLab={targetLab}
              candidates={plotCandidates ?? NO_CANDIDATES}
              axis={axis}
              onAxisChange={setAxisChoice}
              targetIsNeutral={pickScatterAxis(targetChroma) === "chroma"}
            />
          ) : items.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
              {applied.mine
                ? "None of your paints match these filters. Try a looser match."
                : "No alternatives match these filters. Try widening them."}
            </div>
          ) : (
            <SimilarList items={items} linkQuery={linkQuery} targetLab={targetLab} />
          )}
        </div>
      </div>
    </section>
  );
}
