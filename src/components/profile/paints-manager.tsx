"use client";

/**
 * `/my-paints` — the paints you own, and your wishlist.
 *
 * Structured like `schemes-manager`: an auth gate around a list that may assume
 * a user, a loading panel, an empty state that points somewhere useful, and one
 * error string for the page.
 *
 * Two things differ from the schemes page, both because of what the database
 * stores. A row is a catalogue id and nothing else, so everything shown here —
 * name, brand, hex — is joined on from the browse index at render time, and the
 * page can't draw until both have arrived. And an id can outlive its paint, so
 * "not in the index" is a real state with its own row rather than an assertion
 * failure.
 *
 * Filter state is **local React state, not the URL**, which is the opposite of
 * `/paints` and the alternatives panel. The URL is the source of truth there
 * because those views are shareable; this one is `noindex`, per-user, and a link
 * to it means nothing to anyone else, so there is nothing for the URL to buy.
 */
import { useCallback, useId, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { EmptyCard, PageTitle, SignedInGate } from "@/components/profile/signed-in-gate";
import { ActiveFilters } from "@/components/active-filters";
import { BAR_BUTTON, BAR_SELECT, PRIMARY_BUTTON } from "@/components/controls";
import { REVEAL } from "@/components/reveal";
import { ChevronIcon } from "@/components/scheme/icons";
import { MENU_PANEL } from "@/components/scheme/menu";
import { MoreMenu } from "@/components/scheme/more-menu";
import { Segmented } from "@/components/scheme/segmented";
import { useDisclosure } from "@/hooks/use-disclosure";
import { describeBrowseFilters, type ActiveFilterChip } from "@/lib/paints/active-filters";
import { AlertBanner } from "@/components/alert-banner";
import { useAuth } from "@/components/auth/auth-provider";
import { useCollection } from "@/components/collection/collection-provider";
import { LISTS } from "@/components/collection/collection-toggle";
import { useBrowseIndex } from "@/hooks/use-browse-index";
import { PaintFacets } from "@/components/paint-facets";
import { facetOptions, type FacetKind } from "@/lib/paints/facet-availability";
import { makerLabel } from "@/lib/paints/maker-label";
import { filterPaints } from "@/lib/paints/filter";
import {
  COLLECTION_SORTS,
  GROUP_AXES,
  MAX_GROUP_AXES,
  groupCollection,
  type CollectionSort,
  type GroupAxis,
  type PaintGroup,
} from "@/lib/paints/collection-view";
import {
  PAINT_BINDERS,
  PAINT_FORMATS,
  PAINT_TYPES,
  type BrowsePaint,
  type PaintBinder,
  type PaintFormat,
  type PaintType,
} from "@/lib/paints/types";
import type { MetallicFilter } from "@/lib/paints/filter-params";
import type { PaintStatus } from "@/lib/supabase/types";
import { importCollection, removePaints } from "@/lib/data/paint-collection";
import {
  COLLECTION_FILENAME,
  exportCollectionJSON,
  parseCollectionJSON,
} from "@/lib/paints/collection-io";
import { downloadJSON } from "@/lib/download";

export function PaintsManager() {
  return (
    <SignedInGate title="My paints" prompt="Sign in to track your paints">
      <CollectionManager />
    </SignedInGate>
  );
}

/**
 * One list, ready to render: its paints already sorted and split into headings
 * (a single unlabelled group when grouping is off), plus the ids in it that no
 * longer name a real paint.
 */
interface Bucket {
  groups: PaintGroup[];
  count: number;
  stale: string[];
}

const EMPTY_BUCKET: Bucket = { groups: [], count: 0, stale: [] };

/** An action on a card: 24px, the WCAG 2.5.8 floor the rest of the app sizes to. */
const ICON_BUTTON =
  "flex h-6 w-6 flex-none items-center justify-center rounded-md text-[12px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

const AXIS_LABELS: Record<GroupAxis, string> = {
  brand: "Brand",
  range: "Range",
  type: "Type",
  family: "Colour",
};

const SORT_LABELS: Record<CollectionSort, string> = {
  name: "Sort: name",
  hue: "Sort: hue",
  chroma: "Sort: saturation",
  lightness: "Sort: lightness",
};

const CARD_GRID = "grid gap-2.5 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2 xl:grid-cols-3";

/**
 * A paint's row. `group/card` is what its actions wait for; they overlay the end
 * of the name rather than taking width from every name on the page, except where
 * nothing can hover and they're always there.
 */
const CARD =
  "group/card relative flex h-full items-center gap-3 rounded-xl border border-border bg-card p-2.5";
const CARD_NAME = "[overflow-wrap:anywhere] line-clamp-2 [@media(hover:none)]:pr-12";
const CARD_ACTIONS = `absolute right-1.5 top-1.5 flex rounded-lg bg-card p-0.5 ${REVEAL}`;

function CollectionManager() {
  const { user } = useAuth();
  const { entries, ready, phase, setStatus, remove, reload } = useCollection();
  const { paints, loading: indexLoading, loadError } = useBrowseIndex();

  const [search, setSearch] = useState("");
  const [brands, setBrands] = useState<Set<string>>(new Set());
  const [ranges, setRanges] = useState<Set<string>>(new Set());
  const [types, setTypes] = useState<Set<PaintType>>(new Set());
  const [formats, setFormats] = useState<Set<PaintFormat>>(new Set());
  const [binders, setBinders] = useState<Set<PaintBinder>>(new Set());
  const [families, setFamilies] = useState<Set<string>>(new Set());
  const [metallic, setMetallic] = useState<MetallicFilter>("");
  // Display options, not filters: they say how to present the page rather than
  // which paints you want, so "Clear all" leaves them alone — the same split
  // browse makes between its facets and its `sort`.
  //
  // An ordered array rather than a Set, because the order is the nesting: the
  // axis ticked first is the outer heading, which is the only way to get both
  // "Citadel → Base" and "Base → Citadel" out of two checkboxes.
  //
  // Brand + hue rather than the old ungrouped A–Z: alphabetical is a list of
  // words, where brand groups sorted round the spectrum are a picture of what
  // you own — which is the whole point of the page.
  const [groupAxes, setGroupAxes] = useState<GroupAxis[]>(["brand"]);
  const [sort, setSort] = useState<CollectionSort>("hue");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /** Null until a list is picked: then it's whichever one has something in it. */
  const [picked, setPicked] = useState<PaintStatus | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const filtersId = useId();

  /**
   * The collection joined against the catalogue, split by list.
   *
   * `includeDiscontinued` is hard-wired true and the facet is hidden. The
   * default elsewhere is false, which is right for browsing — but a collection
   * is a record of what you have, and plenty of it is discontinued. Filtering
   * those out here would quietly hide paints the user definitely owns, with a
   * control they'd have to find to explain it.
   */
  const { owned, wishlist, total } = useMemo(() => {
    if (!paints) return { owned: EMPTY_BUCKET, wishlist: EMPTY_BUCKET, total: 0 };

    const byId = new Map(paints.map((p) => [p.id, p]));
    const raw: Record<PaintStatus, { paints: BrowsePaint[]; stale: string[] }> = {
      owned: { paints: [], stale: [] },
      wishlist: { paints: [], stale: [] },
    };

    for (const [paintId, status] of entries) {
      const paint = byId.get(paintId);
      if (paint) raw[status].paints.push(paint);
      else raw[status].stale.push(paintId);
    }

    // Filter first, then arrange: `filterPaints` decides which paints you want,
    // `groupCollection` decides how they're laid out.
    const apply = ({ paints: mine, stale }: { paints: BrowsePaint[]; stale: string[] }): Bucket => {
      const kept = filterPaints(mine, {
        search,
        brands: [...brands],
        ranges: [...ranges],
        types: [...types],
        formats: [...formats],
        binders: [...binders],
        families: [...families],
        includeDiscontinued: true,
        metallic: metallic || undefined,
      });
      return { groups: groupCollection(kept, groupAxes, sort), count: kept.length, stale };
    };

    return {
      owned: apply(raw.owned),
      wishlist: apply(raw.wishlist),
      total: entries.size,
    };
  }, [paints, entries, search, brands, ranges, types, formats, binders, families, metallic, groupAxes, sort]);

  /** Tick appends (so tick order is nesting order); untick removes. */
  const toggleAxis = useCallback((axis: GroupAxis) => {
    setGroupAxes((prev) => (prev.includes(axis) ? prev.filter((a) => a !== axis) : [...prev, axis]));
  }, []);

  /**
   * Facet options come from the collection, not the whole catalogue — offering
   * all 40-odd brands when you own paints from three would be a list of dead
   * ends. Unlike the browse sidebar there is no availability pruning pass: the
   * set is already small enough to show whole.
   */
  const options = useMemo(() => {
    // One map rather than a `find` per entry: that was catalogue × collection
    // work on every facet toggle, and both can run to thousands.
    const byId = new Map((paints ?? []).map((p) => [p.id, p]));
    const mine = [...entries.keys()]
      .map((id) => byId.get(id))
      .filter((p): p is BrowsePaint => Boolean(p));
    const uniq = (vs: string[]) => [...new Set(vs)].sort((a, b) => a.localeCompare(b));
    const present = new Set(mine.map((p) => p.type));
    const presentFormats = new Set(mine.map((p) => p.format));
    const presentBinders = new Set(mine.map((p) => p.binder));
    return {
      brands: facetOptions(uniq(mine.map((p) => p.brand)), null, brands, "brands"),
      ranges: facetOptions(uniq(mine.map((p) => p.range)), null, ranges, "ranges"),
      types: facetOptions(
        PAINT_TYPES.filter((t) => present.has(t)),
        null,
        types,
        "types",
      ),
      formats: facetOptions(PAINT_FORMATS.filter((f) => presentFormats.has(f)), null, formats, "formats"),
      binders: facetOptions(PAINT_BINDERS.filter((b) => presentBinders.has(b)), null, binders, "binders"),
      families: facetOptions(uniq(mine.map((p) => p.family)), null, families, "families"),
    };
  }, [paints, entries, brands, ranges, types, formats, binders, families]);

  const toggleFacet = useCallback(
    (key: FacetKind, value: string) => {
      const setter = {
        brands: setBrands,
        ranges: setRanges,
        types: setTypes,
        formats: setFormats,
        binders: setBinders,
        families: setFamilies,
      }[key];
      // One generic updater over six sets of different element types; the cast
      // is contained to this line rather than spread across six handlers.
      (setter as (fn: (prev: Set<string>) => Set<string>) => void)((prev) => {
        const next = new Set(prev);
        if (next.has(value)) next.delete(value);
        else next.add(value);
        return next;
      });
    },
    [],
  );

  const clearFilters = useCallback(() => {
    setSearch("");
    setBrands(new Set());
    setRanges(new Set());
    setTypes(new Set());
    setFormats(new Set());
    setBinders(new Set());
    setFamilies(new Set());
    setMetallic("");
  }, []);

  const facets = { brands, ranges, types, formats, binders, families, metallic };
  // The same chips browse shows, from the same function. `sort` is only there to
  // complete the shape: it's never a chip.
  const chips = describeBrowseFilters({
    ...facets,
    search: search.trim(),
    includeDiscontinued: false,
    mine: "",
    sort: "name",
  });
  const removeChip = (c: ActiveFilterChip) => {
    if (c.kind === "search") setSearch("");
    else if (c.kind === "metallic") setMetallic("");
    else if (c.value) toggleFacet(c.kind as FacetKind, c.value);
  };

  const doExport = useCallback(() => {
    downloadJSON(
      exportCollectionJSON([...entries].map(([paintId, status]) => ({ paintId, status }))),
      COLLECTION_FILENAME,
    );
  }, [entries]);

  const doImport = useCallback(
    async (file: File) => {
      if (!user) return;
      setBusy(true);
      setError(null);
      let wrote = false;
      try {
        const parsed = parseCollectionJSON(await file.text());
        if (parsed.length === 0) {
          setError("That file didn't contain any paints we could read.");
          return;
        }
        // Replace is destructive and irreversible, so it is the branch that has
        // to be chosen — cancelling the prompt merges rather than aborting,
        // because merging is the safe outcome and the file is already open.
        const replace =
          entries.size > 0 &&
          window.confirm(
            `Import ${parsed.length} paints.\n\n` +
              "OK: replace your collection with this file.\n" +
              "Cancel: merge it into what you already have.",
          );
        // Write first, then remove what the file doesn't mention. The other
        // order — empty the collection, then import — lost everything on a
        // dropped connection between the two; this way round a failure leaves
        // extra paints, never missing ones.
        wrote = true;
        await importCollection(user.id, parsed);
        if (replace) {
          const keep = new Set(parsed.map((e) => e.paintId));
          await removePaints(
            user.id,
            [...entries.keys()].filter((id) => !keep.has(id)),
          );
        }
      } catch (e) {
        // `parseCollectionJSON` throws messages written for the user ("That
        // file isn't valid JSON"), so they're shown as-is; anything else is a
        // network or database failure and gets the generic line.
        setError(e instanceof Error ? e.message : "Couldn't import that file.");
      } finally {
        // In `finally`, not after the writes: a failure part way through has
        // still changed the server, and the page must show what's really
        // there rather than the collection from before the import.
        if (wrote) await reload();
        setBusy(false);
      }
    },
    [entries, reload, user],
  );

  if (!user) return null; // Guard keeps TypeScript happy; the gate handles it.

  const page = (body: ReactNode, controls?: ReactNode) => (
    <>
      <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-3">
        <PageTitle>My paints</PageTitle>
        {controls}
      </div>
      {body}
      {error ? <AlertBanner message={error} onDismiss={() => setError(null)} /> : null}
    </>
  );

  // Before the `!ready` branch, which a failed load would otherwise sit in for
  // good: `ready` never turns true after a failure, so this page used to say
  // "Loading your paints…" indefinitely with nothing to retry.
  if (phase === "failed") {
    return page(
      <EmptyCard title="Couldn&#8217;t load your paints">
        <button type="button" onClick={() => void reload()} className={BAR_BUTTON}>
          Try again
        </button>
      </EmptyCard>,
    );
  }

  if (!ready || indexLoading) {
    return page(<p className="text-sm text-muted-foreground">Loading your paints…</p>);
  }

  if (loadError) {
    return page(
      <EmptyCard title="Couldn&#8217;t load the paint database">
        <button type="button" onClick={() => window.location.reload()} className={BAR_BUTTON}>
          Try again
        </button>
      </EmptyCard>,
    );
  }

  const more = (
    <div className="ml-auto flex items-center gap-3">
      <span role="status" className="text-[13px] text-muted-foreground">
        {busy ? "Importing…" : ""}
      </span>
      <MoreMenu
        onImportFile={busy ? undefined : (file) => void doImport(file)}
        onExport={total > 0 ? doExport : undefined}
      />
    </div>
  );

  if (total === 0) {
    return page(
      <EmptyCard title="No paints yet">
        <Link href="/paints" className={PRIMARY_BUTTON}>
          Browse paints
        </Link>
      </EmptyCard>,
      more,
    );
  }

  const hasOwned = [...entries.values()].includes("owned");
  const list: PaintStatus = picked ?? (hasOwned ? "owned" : "wishlist");
  const bucket = list === "owned" ? owned : wishlist;
  const count = (b: Bucket) => b.count + b.stale.length;

  return page(
    // The second row takes the sidebar's spare height: with auto rows it's shared
    // out, and a short list sat far below the search.
    <div className="grid gap-x-8 gap-y-5 md:grid-cols-[216px_minmax(0,1fr)] md:grid-rows-[auto_1fr]">
      <aside
        id={filtersId}
        aria-label="Filters"
        // Under the search on a phone, where its button is.
        className={`order-2 md:order-none md:row-span-2 ${filtersOpen ? "" : "hidden md:block"}`}
      >
        <PaintFacets
          options={options}
          selected={{
            ...facets,
            // Never applied here — see the `includeDiscontinued` note above —
            // and the control is hidden, so this value is inert.
            includeDiscontinued: true,
            // The page *is* the collection, and never passes the control.
            mine: "",
          }}
          onToggle={toggleFacet}
          onMetallic={setMetallic}
          onDiscontinued={() => {}}
          show={{ discontinued: false }}
        />
      </aside>

      <div className="flex min-w-0 flex-wrap gap-2">
        <input
          type="search"
          aria-label="Search your paints"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search"
          className="h-9 min-w-0 flex-[1_0_100%] rounded-lg border border-border bg-card px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring sm:flex-1 sm:text-sm"
        />
        <button
          type="button"
          onClick={() => setFiltersOpen((o) => !o)}
          aria-expanded={filtersOpen}
          aria-controls={filtersId}
          className={`${BAR_BUTTON} md:hidden`}
        >
          Filters{" "}
          {chips.length > 0 ? <span className="text-primary">{chips.length}</span> : null}
        </button>
        <GroupMenu axes={groupAxes} onToggle={toggleAxis} />
        <select
          aria-label="Sort"
          value={sort}
          onChange={(e) => setSort(e.target.value as CollectionSort)}
          className={BAR_SELECT}
        >
          {COLLECTION_SORTS.map((key) => (
            <option key={key} value={key}>
              {SORT_LABELS[key]}
            </option>
          ))}
        </select>
      </div>

      <div className="order-3 min-w-0 md:order-none">
        <ActiveFilters
          chips={chips}
          onRemove={removeChip}
          onClear={clearFilters}
          className="mb-4"
        />
        <PaintSection
          list={list}
          bucket={bucket}
          filtered={chips.length > 0}
          showBrand={!groupAxes.includes("brand")}
          onMove={(id) => void setStatus(id, list === "owned" ? "wishlist" : "owned")}
          onRemove={(id) => void remove(id)}
        />
      </div>
    </div>,
    <>
      <div className="order-last w-full sm:order-none sm:w-auto">
        <Segmented<PaintStatus>
          full
          label="List"
          value={list}
          onChange={setPicked}
          options={[
            { value: "owned", label: <ListLabel list="owned" count={count(owned)} /> },
            { value: "wishlist", label: <ListLabel list="wishlist" count={count(wishlist)} /> },
          ]}
        />
      </div>
      {more}
    </>,
  );
}

const LIST_NAMES: Record<PaintStatus, string> = { owned: "Owned", wishlist: "Wishlist" };

function ListLabel({ list, count }: { list: PaintStatus; count: number }) {
  return (
    <span className="px-1.5">
      <span aria-hidden>{LISTS[list].icon} </span>
      {LIST_NAMES[list]} <span className="opacity-70">{count.toLocaleString()}</span>
    </span>
  );
}

/**
 * What the list is grouped by: up to two, nested in the order they were ticked.
 *
 * Past two the rest disable, rather than the oldest pick silently dropping out:
 * nothing rearranges behind the user's back.
 */
function GroupMenu({
  axes,
  onToggle,
}: {
  axes: GroupAxis[];
  onToggle: (axis: GroupAxis) => void;
}) {
  const { open, rootRef, buttonProps, panelProps } = useDisclosure();
  const full = axes.length >= MAX_GROUP_AXES;
  return (
    <div ref={rootRef} className="relative flex-none">
      <button {...buttonProps} className={BAR_BUTTON}>
        Group: {axes.map((a) => AXIS_LABELS[a].toLowerCase()).join(", ") || "none"}
        <ChevronIcon className="h-3.5 w-3.5" />
      </button>
      {open && (
        <fieldset {...panelProps} className={`${MENU_PANEL} left-0 w-[170px] sm:left-auto sm:right-0`}>
          <legend className="sr-only">Group by (up to {MAX_GROUP_AXES})</legend>
          {GROUP_AXES.map((axis) => {
            const checked = axes.includes(axis);
            const disabled = !checked && full;
            return (
              <label
                key={axis}
                className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13.5px] ${
                  disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer hover:bg-muted"
                }`}
              >
                <input
                  type="checkbox"
                  className="accent-[var(--primary)]"
                  checked={checked}
                  disabled={disabled}
                  onChange={() => onToggle(axis)}
                />
                {AXIS_LABELS[axis]}
              </label>
            );
          })}
        </fieldset>
      )}
    </div>
  );
}

function PaintSection({
  list,
  bucket,
  filtered,
  showBrand,
  onMove,
  onRemove,
}: {
  list: PaintStatus;
  bucket: Bucket;
  filtered: boolean;
  /** Off while the headings already say it. */
  showBrand: boolean;
  onMove: (paintId: string) => void;
  onRemove: (paintId: string) => void;
}) {
  const moveLabel = list === "owned" ? "Move to wishlist" : "Move to owned";
  // The icon of the list the button moves the paint *to*, from the one place
  // each list is named — so this page and the ✓/☆ toggles everywhere else can't
  // end up using different glyphs for the same two lists.
  const moveIcon = list === "owned" ? LISTS.wishlist.icon : LISTS.owned.icon;

  return (
    <section aria-label={LIST_NAMES[list]}>
      {bucket.count + bucket.stale.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">
          {filtered ? "No matches" : "Nothing here yet"}
        </p>
      ) : (
        <div className="space-y-6">
          {bucket.groups.map((group) => (
            <GroupBlock
              key={group.key || "all"}
              group={group}
              depth={0}
              showBrand={showBrand}
              moveLabel={moveLabel}
              moveIcon={moveIcon}
              onMove={onMove}
              onRemove={onRemove}
            />
          ))}

          {/* Ids with no paint behind them any more — a rename, or a brand
              dropped from the catalogue. Shown rather than silently skipped:
              the count would otherwise not add up, and the only way to clear
              one is a Remove button, which needs a row to sit on. Kept out of
              the groups: there's no brand or family to file them under. */}
          {bucket.stale.length > 0 ? (
            <ul className={CARD_GRID}>
              {bucket.stale.map((paintId) => (
                <li key={paintId}>
                  <div className={`${CARD} border-dashed`}>
                    <span
                      className="h-10 w-10 flex-none rounded-lg border border-dashed border-border"
                      aria-hidden="true"
                    />
                    <span className="min-w-0 flex-1">
                      <span className={`font-mono text-xs ${CARD_NAME}`}>{paintId}</span>
                      <span className="block text-xs text-muted-foreground">
                        No longer in the catalogue
                      </span>
                    </span>
                    <span className={CARD_ACTIONS}>
                      <RemoveButton name={paintId} onClick={() => onRemove(paintId)} />
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      )}
    </section>
  );
}

/** `title` and `aria-label` are the same string, as on every icon button here. */
function RemoveButton({ name, onClick }: { name: string; onClick: () => void }) {
  const label = `Remove ${name} from your collection`;
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label} className={ICON_BUTTON}>
      <span aria-hidden>✕</span>
    </button>
  );
}

/**
 * One heading and what's under it — its subgroups, or its paints.
 *
 * Recursive because grouping takes up to two axes, and the two levels differ
 * only in heading level and weight. A group with an empty key is the ungrouped
 * whole, which is why there is one shape here rather than a branch: no key, no
 * heading.
 */
function GroupBlock({
  group,
  depth,
  showBrand,
  moveLabel,
  moveIcon,
  onMove,
  onRemove,
}: {
  group: PaintGroup;
  depth: number;
  showBrand: boolean;
  moveLabel: string;
  moveIcon: string;
  onMove: (paintId: string) => void;
  onRemove: (paintId: string) => void;
}) {
  // Heading level tracks depth, so the page's outline stays h1 → h2 → h3 rather
  // than repeating one level for two different things.
  const Heading = depth === 0 ? "h2" : "h3";

  return (
    <div>
      {group.key ? (
        <Heading className={`mb-2 font-semibold ${depth === 0 ? "text-sm" : "text-[13px]"}`}>
          {group.label}{" "}
          <span className="font-normal text-muted-foreground">{group.paints.length}</span>
        </Heading>
      ) : null}

      {group.groups.length > 0 ? (
        <div className="space-y-4">
          {group.groups.map((child) => (
            <GroupBlock
              key={child.key}
              group={child}
              depth={depth + 1}
              showBrand={showBrand}
              moveLabel={moveLabel}
              moveIcon={moveIcon}
              onMove={onMove}
              onRemove={onRemove}
            />
          ))}
        </div>
      ) : (
        <ul className={CARD_GRID}>
          {group.paints.map((paint) => (
            <li key={paint.id}>
              <div className={`${CARD} shadow-sm`}>
                <span
                  className="h-10 w-10 flex-none rounded-lg ring-1 ring-inset ring-foreground/15"
                  style={{ backgroundColor: paint.hex }}
                  aria-hidden="true"
                />
                <span className="min-w-0 flex-1">
                  <Link
                    href={`/paints/${paint.id}`}
                    className={`text-sm font-medium leading-snug hover:underline ${CARD_NAME}`}
                  >
                    {paint.name}
                  </Link>
                  <span className="block truncate text-xs text-muted-foreground">
                    {[
                      showBrand ? makerLabel(paint) : paint.code,
                      paint.range,
                      paint.discontinued && "discontinued",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </span>
                <span className={CARD_ACTIONS}>
                  <button
                    type="button"
                    onClick={() => onMove(paint.id)}
                    aria-label={`${moveLabel}: ${paint.name}`}
                    title={`${moveLabel}: ${paint.name}`}
                    className={ICON_BUTTON}
                  >
                    <span aria-hidden>{moveIcon}</span>
                  </button>
                  <RemoveButton name={paint.name} onClick={() => onRemove(paint.id)} />
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
