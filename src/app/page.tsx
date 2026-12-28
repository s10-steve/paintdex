import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { getAllPaints, getBrands, getPaintById } from "@/lib/paints/load";
import { brandPath } from "@/lib/paints/brand-pages";
import { COLOUR_FAMILIES } from "@/lib/color";
import { FAMILY_COLOURS } from "@/lib/paints/family-colours";
import { resolvePresets } from "@/lib/scheme/presets";
import { JsonLd } from "@/components/json-ld";
import { HomeSearch } from "@/components/home-search";
import { HomeSchemeCarousel } from "@/components/home-scheme-carousel";
import { BAR_BUTTON, PRIMARY_BUTTON } from "@/components/controls";
import samplePoster from "@/../public/sample-poster.jpg";

// Keep in sync with `metadataBase` in src/app/layout.tsx.
const BASE_URL = "https://paintdex.app";

export const metadata: Metadata = {
  // `absolute` opts out of the "%s · Paintdex" template so the homepage keeps its
  // full standalone title rather than getting a suffix.
  title: {
    absolute: "Paintdex — miniature paint database & colour scheme visualiser",
  },
  description:
    "Compare miniature paint colours across brands, find alternatives to any paint with perceptual colour matching, and plan whole paint schemes.",
  alternates: { canonical: "/" },
};

// schema.org WebSite (with a SearchAction so search engines can offer a sitelinks
// search box pointing at the browse page) plus a minimal Organization node.
const websiteJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${BASE_URL}/#website`,
      url: `${BASE_URL}/`,
      name: "Paintdex",
      description:
        "Compare miniature paints across brands with hex colour values, find alternatives with perceptual colour matching, plan and share whole paint schemes.",
      publisher: { "@id": `${BASE_URL}/#organization` },
      potentialAction: {
        "@type": "SearchAction",
        target: {
          "@type": "EntryPoint",
          urlTemplate: `${BASE_URL}/paints?q={search_term_string}`,
        },
        "query-input": "required name=search_term_string",
      },
    },
    {
      "@type": "Organization",
      "@id": `${BASE_URL}/#organization`,
      name: "Paintdex",
      url: `${BASE_URL}/`,
      logo: `${BASE_URL}/logo.svg`,
    },
  ],
};

/**
 * The share image is a real export from the studio (statically imported, so a
 * missing file is a build error rather than a silent 404), which is what stops the
 * homepage from ever advertising something the feature doesn't actually produce.
 * The committed file is the 2× export downscaled to the poster's logical size —
 * 1080×1350, the 4:5 entry in `POSTER_FORMATS` (`src/lib/scheme/poster.ts`). If
 * it is ever re-exported at another aspect, this caption's framing goes with it.
 *
 * Painter of the model pictured; the export carries the credit too.
 */
const POSTER_CREDIT = "@kasperhawser";

/**
 * The collection card's picture: a few paints from the example schemes, as they
 * look with a mark against them. Ids, like the presets, so a colour correction
 * reaches it; one that leaves the catalogue is skipped.
 */
const SAMPLE_COLLECTION: { id: string; wishlist?: boolean }[] = [
  { id: "vallejo-sand-yellow" },
  { id: "vallejo-aged-white" },
  { id: "ak-interactive-winter-streaking-grime", wishlist: true },
  { id: "citadel-elysian-green" },
  { id: "vallejo-black-grey" },
  { id: "scale-75-victorian-brass", wishlist: true },
  { id: "citadel-khorne-red" },
  { id: "citadel-pallid-wych-flesh", wishlist: true },
  { id: "citadel-white-scar" },
];

export default function Home() {
  const paints = getAllPaints();
  const brands = getBrands();
  // Resolved at build time, so the examples always carry current catalogue
  // hexes and the 4,900-paint catalogue never reaches the client bundle.
  const presets = resolvePresets(getPaintById);
  const sample = SAMPLE_COLLECTION.flatMap(({ id, wishlist }) => {
    const paint = getPaintById(id);
    return paint ? [{ paint, wishlist }] : [];
  });

  return (
    <main className="mx-auto max-w-5xl px-4">
      <JsonLd data={websiteJsonLd} />
      <section className="pb-11 pt-10 text-center">
        <h1 className="text-balance text-[clamp(32px,5vw,48px)] font-bold leading-[1.1] tracking-tight">
          Find the right miniature paint
        </h1>
        <p className="mt-3 text-[17px] text-muted-foreground">
          {paints.length.toLocaleString("en-GB")} paints from {brands.length} brands
        </p>

        <HomeSearch />

        <div className="mx-auto mt-3.5 flex max-w-[600px] overflow-hidden rounded-lg">
          {COLOUR_FAMILIES.map((family) => (
            <Link
              key={family}
              href={`/paints?family=${family}`}
              title={`Browse ${family} paints`}
              aria-label={`Browse ${family} paints`}
              className="h-9 flex-1 transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-foreground"
              style={{ backgroundColor: FAMILY_COLOURS[family] }}
            />
          ))}
        </div>

        <ul className="mt-4 flex flex-wrap items-center justify-center gap-x-4 text-[13.5px] text-muted-foreground">
          {brands.map((brand) => (
            <li key={brand}>
              <Link
                href={brandPath(brand)}
                className="inline-flex min-h-7 items-center hover:text-foreground hover:underline"
              >
                {brand}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="pb-12" aria-labelledby="plan-heading">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 id="plan-heading" className="text-2xl font-bold tracking-tight">
            Plan your scheme
          </h2>
          <Link href="/visualiser" className={PRIMARY_BUTTON}>
            Open the visualiser
          </Link>
        </div>
        <HomeSchemeCarousel presets={presets} />
      </section>

      <div className="grid items-start gap-4 pb-12 md:grid-cols-2">
        <section className={CARD} aria-labelledby="share-heading">
          <h2 id="share-heading" className="text-xl font-bold tracking-tight">
            Share the finished model
          </h2>
          <p className="mb-4 mt-1.5 text-muted-foreground">
            Add a photo of your models to share your paint scheme
          </p>
          {/* Points at the scheme actually pictured — the 30K model, not the
              40K one that owns the `death-guard` slug. */}
          <Link href="/visualiser?preset=death-guard-30k" className={BAR_BUTTON}>
            Try it with this scheme
          </Link>
          <figure className="mt-5">
            <Image
              src={samplePoster}
              sizes="(min-width: 1024px) 456px, (min-width: 768px) 45vw, 100vw"
              alt="An example share image: a bone-and-green painted war engine, with six labelled callouts around it naming the paints used for its armour, metallics, rubber and lenses."
              className="h-auto w-full rounded-[10px]"
            />
            <figcaption className="mt-2 text-xs text-muted-foreground">
              Painted by {POSTER_CREDIT}
            </figcaption>
          </figure>
        </section>

        <section className={CARD} aria-labelledby="track-heading">
          <h2 id="track-heading" className="text-xl font-bold tracking-tight">
            Track your collection
          </h2>
          <p className="mb-4 mt-1.5 text-muted-foreground">
            Track your paints and the visualiser will suggest similar ones you own
          </p>
          <Link href="/my-paints" className={BAR_BUTTON}>
            Open My paints
          </Link>
          <ul className="mt-3 divide-y divide-border">
            {sample.map(({ paint, wishlist }) => (
              <li key={paint.id} className="flex items-center gap-3 py-2.5">
                <span
                  aria-hidden
                  className="h-9 w-9 flex-none rounded-lg ring-1 ring-inset ring-foreground/15"
                  style={{ backgroundColor: paint.hex }}
                />
                <span className="min-w-0 flex-1">
                  <Link
                    href={`/paints/${paint.id}`}
                    className="block truncate text-[15px] font-medium hover:underline"
                  >
                    {paint.name}
                  </Link>
                  <span className="block truncate text-xs text-muted-foreground">
                    {paint.brand} · {paint.range}
                  </span>
                </span>
                {/* A picture of the lists, not the visitor's own. */}
                <span
                  aria-hidden
                  className={`flex-none text-[13px] ${
                    wishlist ? "text-primary" : "text-muted-foreground"
                  }`}
                >
                  {wishlist ? "☆ Wishlist" : "✓ Own"}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}

const CARD = "min-w-0 rounded-xl border border-border bg-card p-5 shadow-sm sm:p-6";
