import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { CollectionToggle } from "@/components/collection/collection-toggle";
import { BAR_BUTTON } from "@/components/controls";
import { PaintCard } from "@/components/paint-card";
import {
  browseHref,
  colourChart,
  formerRangeBrand,
  getBrandPage,
  getBrandPages,
  getRangePage,
  paintCount,
  rangeFormat,
} from "@/lib/paints/brand-pages";
import { pageMetadata } from "@/lib/page-metadata";

type Params = { params: Promise<{ brand: string; range: string }> };

export function generateStaticParams() {
  return getBrandPages().flatMap((b) =>
    b.ranges.map((r) => ({ brand: b.slug, range: r.slug })),
  );
}

// Every range is enumerated above, so anything else is a static 404.
export const dynamicParams = false;

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { brand, range } = await params;
  const page = getRangePage(brand, range);
  if (!page) return { title: "Range not found" };
  // The name people still search for, on the ranges that were sold under it.
  const former = formerRangeBrand(page);
  // Some ranges have codes on only a handful of their paints.
  const coded = page.paints.filter((p) => p.code).length > page.paints.length / 2;
  const codes = coded ? "names, codes and hex values" : "names and hex values";
  return pageMetadata({
    title: `${page.fullName}${former ? ` (${former})` : ""} paint chart`,
    description: `Paint chart of ${
      page.paints.length === 1 ? "the 1 paint" : `all ${paintCount(page.paints.length)}`
    } in ${page.fullName}${former ? `, formerly ${former}` : ""}, with ${codes}. Open any colour to find its closest match from other brands.`,
    path: page.path,
  });
}

export default async function RangePage({ params }: Params) {
  const { brand: brandParam, range: rangeParam } = await params;
  const brandPage = getBrandPage(brandParam);
  const page = getRangePage(brandParam, rangeParam);
  if (!brandPage || !page) notFound();
  const { brand } = brandPage;
  const groups = colourChart(page.paints);
  const former = formerRangeBrand(page);
  const others = brandPage.ranges.filter((r) => r !== page);

  return (
    <main className="mx-auto max-w-6xl px-4 py-6">
      <Breadcrumbs
        trail={[
          { name: "Brands", path: "/brands" },
          { name: brand, path: brandPage.path },
          { name: page.name, path: page.path },
        ]}
      />
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3.5">
        <div>
          <h1 className="text-[28px] font-bold leading-[1.15] tracking-tight">
            {page.fullName} paint chart
          </h1>
          <p className="mt-1 text-[15px] text-muted-foreground">
            {former ? `Formerly ${former} · ` : ""}
            {paintCount(page.paints.length)} · {rangeFormat(page)}
            {page.discontinued ? " · Discontinued" : ""}
          </p>
        </div>
        <Link href={browseHref(brand, page)} className={BAR_BUTTON}>
          Search and filter
        </Link>
      </div>

      {groups.map((g) => (
        <section key={g.label} className="mb-8">
          {groups.length > 1 ? (
            <h2 className="mb-3 text-lg font-bold tracking-tight">
              {g.label}{" "}
              <span className="text-[13px] font-normal text-muted-foreground">
                {g.paints.length}
              </span>
            </h2>
          ) : null}
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            {g.paints.map((p) => (
              <li key={p.id} className="min-w-0">
                <PaintCard
                  paint={p}
                  detail={p.code ? `${p.code} · ${p.hex}` : p.hex}
                  // Up to 235 links on one page; prefetching each as it scrolls
                  // into view would fetch hundreds of pages nobody asked for.
                  prefetch={false}
                  action={<CollectionToggle paintId={p.id} paintName={p.name} reveal />}
                />
              </li>
            ))}
          </ul>
        </section>
      ))}

      {others.length > 0 ? (
        <section aria-labelledby="other-ranges" className="border-t border-border pt-6">
          <h2 id="other-ranges" className="mb-2 text-lg font-bold tracking-tight">
            Other {brand} ranges
          </h2>
          <ul className="flex flex-wrap gap-x-4 text-[13.5px] text-muted-foreground">
            {others.map((r) => (
              <li key={r.slug}>
                <Link
                  href={r.path}
                  prefetch={false}
                  className="inline-flex min-h-7 items-center hover:text-foreground hover:underline"
                >
                  {r.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </main>
  );
}
