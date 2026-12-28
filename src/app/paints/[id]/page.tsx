import type { Metadata } from "next";
import Link from "next/link";
import { Fragment } from "react";
import { notFound } from "next/navigation";
import {
  getAllPaints,
  getBrands,
  getPaintById,
  getSimilarColours,
} from "@/lib/paints/load";
import { BROWSE_INDEX_URL } from "@/lib/paints/browse-index";
import { formerBrand } from "@/lib/paints/brand-aliases";
import { brandPath, rangePath } from "@/lib/paints/brand-pages";
import { closestElsewhere, shadeAndHighlight } from "@/lib/paints/paint-notes";
import { facetLabel } from "@/lib/paints/facet-availability";
import { PAINT_TYPES, rangesOf, VALUE_LABELS, type Paint, type PaintWithLab } from "@/lib/paints/types";
import { CopyHex } from "@/components/copy-hex";
import { SimilarColours, type SimilarItem } from "@/components/similar-colours";
import { BreadcrumbJsonLd } from "@/components/breadcrumbs";
import { BackToBrowse } from "@/components/back-to-browse";
import { CollectionButtons } from "@/components/collection/collection-toggle";

const MAKER_LINK = "hover:text-foreground hover:underline";

export function generateStaticParams() {
  return getAllPaints().map((p) => ({ id: p.id }));
}

// Every paint id is enumerated above and prerendered at build time, when the
// precomputed `.cache/similar-index.json` (read by getSimilarColours) exists.
// Disallow on-demand rendering so an unknown id 404s statically instead of
// trying to read that cache file at request time, where it wouldn't be present.
export const dynamicParams = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const paint = getPaintById(id);
  if (!paint) return { title: "Paint not found" };
  const title = `${paint.name} — ${paint.brand}`;
  // "formerly Citadel" keeps the name people still search for on the pages
  // that were indexed under it.
  const former = formerBrand(paint);
  const maker = former
    ? `${paint.brand} (formerly ${former}), ${paint.range}`
    : `${paint.brand} (${paint.range})`;
  const description = `${paint.name} by ${maker} — hex ${paint.hex}. Compare ${paint.name} to visually similar alternatives from other brands.`;
  return {
    title,
    description,
    alternates: { canonical: `/paints/${id}` },
    // Per-paint title/description for shared links; the shared og-image.png
    // (from the root layout) is reused as the preview image.
    openGraph: { title, description, url: `/paints/${id}` },
  };
}

/** Strip the enriched record down to the serializable Paint shape for props. */
function toPaint(p: PaintWithLab): Paint {
  const { lab: _lab, family: _family, ...paint } = p;
  void _lab;
  void _family;
  return paint;
}

function toItems(
  list: { paint: PaintWithLab; distance: number }[],
): SimilarItem[] {
  return list.map(({ paint, distance }) => ({ paint: toPaint(paint), distance }));
}

export default async function PaintDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const paint = getPaintById(id);
  if (!paint) notFound();

  const { all } = getSimilarColours(paint.id);
  const similarAll = toItems(all);

  const brands = getBrands();
  const catalogue = getAllPaints();
  // Types present in the catalogue, in the canonical PAINT_TYPES order.
  const presentTypes = new Set(catalogue.map((p) => p.type));
  const types = PAINT_TYPES.filter((t) => presentTypes.has(t));
  const ranges = [...new Set(catalogue.flatMap(rangesOf))].sort((a, b) =>
    a.localeCompare(b),
  );

  const type = VALUE_LABELS[paint.type] ?? paint.type;
  const facts: [string, string][] = [
    ["Type", paint.metallic ? `${type}, metallic` : type],
    ["Format", VALUE_LABELS[paint.format]],
    ["Binder", VALUE_LABELS[paint.binder]],
    ["Colour", facetLabel("families", paint.family)],
    ...(paint.discontinued ? [["Status", "Discontinued"] as [string, string]] : []),
  ];

  const { shade, highlight } = shadeAndHighlight(paint, catalogue);
  const other = closestElsewhere(paint, catalogue);
  const picks = [
    ["Shade with", shade],
    ["Highlight with", highlight],
    // Past "Close" it isn't a stand-in for this paint.
    ["Closest other brand", other && other.distance < 10 ? other.paint : null],
  ].filter((p): p is [string, PaintWithLab] => p[1] !== null);

  // Home → Brands → brand → range → paint. Deliberately not a Product node:
  // these paints aren't sold on Paintdex (no offers/review/aggregateRating), and
  // Google validates `@type: "Product"` as a real product listing regardless of
  // intent, which Search Console was flagging as a structured-data error on
  // every paint page.
  const trail = [
    { name: "Brands", path: "/brands" },
    { name: paint.brand, path: brandPath(paint.brand) },
    { name: paint.range, path: rangePath(paint.brand, paint.range) },
    { name: paint.name, path: `/paints/${paint.id}` },
  ];

  return (
    <main className="mx-auto max-w-6xl px-4 py-6">
      {/* SimilarColours fetches the browse index unconditionally (to re-rank on
          filter and to grey out dead facets), so this adds no bytes — it just
          stops the download waiting on the client component to mount. Matters
          most for a shared link that already carries filters, where the panel
          can't render its results until the index lands. Hoisted to <head>. */}
      <link
        rel="preload"
        href={BROWSE_INDEX_URL}
        as="fetch"
      />
      <BreadcrumbJsonLd trail={trail} />
      <BackToBrowse />

      <section className="mb-8 grid overflow-hidden rounded-xl border border-border bg-card shadow-sm md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div
          className="flex min-h-[180px] items-end p-3.5 md:min-h-[220px]"
          style={{ backgroundColor: paint.hex }}
        >
          <CopyHex hex={paint.hex} />
        </div>

        <div className="flex flex-col justify-between gap-6 p-5 md:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3.5">
            <div className="min-w-0">
              <h1 className="text-[28px] font-bold leading-[1.15] tracking-tight [overflow-wrap:anywhere]">
                {paint.name}
              </h1>
              <p className="mt-1 text-[15px] text-muted-foreground">
                <Link href={brandPath(paint.brand)} className={MAKER_LINK}>
                  {paint.brand}
                </Link>
                {paint.code ? ` ${paint.code}` : ""} ·{" "}
                {rangesOf(paint).map((range, i) => (
                  <Fragment key={range}>
                    {i > 0 ? ", " : ""}
                    <Link href={rangePath(paint.brand, range)} className={MAKER_LINK}>
                      {range}
                    </Link>
                  </Fragment>
                ))}
              </p>
            </div>
            {/* A client component in a server page: it renders nothing until
                someone is signed in, so the prerendered HTML is unchanged. */}
            <CollectionButtons paintId={paint.id} />
          </div>

          {picks.length > 0 ? (
            <ul className="grid gap-3 sm:grid-cols-3">
              {picks.map(([label, p]) => (
                <li key={label}>
                  <Link href={`/paints/${p.id}`} className="group flex items-center gap-2.5">
                    <span
                      className="h-9 w-9 flex-none rounded-lg ring-1 ring-inset ring-foreground/15"
                      style={{ backgroundColor: p.hex }}
                      aria-hidden="true"
                    />
                    <span className="min-w-0 text-sm">
                      <span className="block text-xs text-muted-foreground">{label}</span>
                      <span className="block truncate font-medium group-hover:underline">
                        {p.name}
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {p.brand === paint.brand ? p.range : `${p.brand} · ${p.range}`}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}

          <dl className="flex flex-wrap gap-x-9 gap-y-3 text-sm">
            {facts.map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs text-muted-foreground">{k}</dt>
                <dd className="font-medium">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <SimilarColours
        target={toPaint(paint)}
        all={similarAll}
        brands={brands}
        types={types}
        ranges={ranges}
      />
    </main>
  );
}
