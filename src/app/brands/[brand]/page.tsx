import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { ColourStrip } from "@/components/colour-strip";
import { BAR_BUTTON } from "@/components/controls";
import {
  browseHref,
  getBrandPage,
  getBrandPages,
  paintCount,
  rangeFormat,
  sampleColours,
} from "@/lib/paints/brand-pages";
import { pageMetadata } from "@/lib/page-metadata";

type Params = { params: Promise<{ brand: string }> };

export function generateStaticParams() {
  return getBrandPages().map((b) => ({ brand: b.slug }));
}

// Every brand is enumerated above, so anything else is a static 404.
export const dynamicParams = false;

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const page = getBrandPage((await params).brand);
  if (!page) return { title: "Brand not found" };
  const { brand, former, paints, ranges, path } = page;
  const known = former ? `${brand} (formerly ${former})` : brand;
  const biggest = ranges.slice(0, 4).map((r) => r.name);
  const listed =
    ranges.length > biggest.length
      ? `including ${biggest.join(", ")}`
      : biggest.join(", ");
  return pageMetadata({
    title: `${former ? `${brand} (${former})` : brand} paint ranges and colour charts`,
    description: `All ${paintCount(paints.length)} from ${known} by range, ${listed}. See every colour with its hex value and find matches from other brands.`,
    path,
  });
}

export default async function BrandPage({ params }: Params) {
  const page = getBrandPage((await params).brand);
  if (!page) notFound();
  const { brand, former, paints, ranges, path } = page;

  return (
    <main className="mx-auto max-w-6xl px-4 py-6">
      <Breadcrumbs trail={[{ name: "Brands", path: "/brands" }, { name: brand, path }]} />
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3.5">
        <div>
          <h1 className="text-[28px] font-bold leading-[1.15] tracking-tight">{brand} paints</h1>
          <p className="mt-1 text-[15px] text-muted-foreground">
            {former ? `Formerly ${former} · ` : ""}
            {paintCount(paints.length)} · {ranges.length} range{ranges.length === 1 ? "" : "s"}
          </p>
        </div>
        <Link href={browseHref(brand)} className={BAR_BUTTON}>
          Search and filter
        </Link>
      </div>

      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {ranges.map((r) => (
          <li key={r.slug}>
            <Link
              href={r.path}
              className="block overflow-hidden rounded-xl border border-border bg-card shadow-sm transition-colors hover:border-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ColourStrip className="h-16" colours={sampleColours(r.paints)} />
              <span className="block px-3.5 pb-3.5 pt-3">
                <span className="block font-medium">{r.name}</span>
                <span className="block text-[13px] text-muted-foreground">
                  {paintCount(r.paints.length)} ·{" "}
                  {r.discontinued ? "Discontinued" : rangeFormat(r)}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
