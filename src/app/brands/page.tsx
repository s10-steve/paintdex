import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { ColourStrip } from "@/components/colour-strip";
import { getBrandPages, paintCount, sampleColours } from "@/lib/paints/brand-pages";
import { pageMetadata } from "@/lib/page-metadata";

export function generateMetadata(): Metadata {
  const names = getBrandPages().map((b) => (b.former ? `${b.brand} (${b.former})` : b.brand));
  return pageMetadata({
    title: "Miniature paint brands and colour charts",
    description: `Colour charts with hex values for every paint range from ${names.slice(0, -1).join(", ")} and ${names.at(-1)}.`,
    path: "/brands",
  });
}

export default function BrandsPage() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-6">
      <Breadcrumbs trail={[{ name: "Brands", path: "/brands" }]} />
      <h1 className="mb-6 text-[28px] font-bold leading-[1.15] tracking-tight">Paint brands</h1>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {getBrandPages().map((b) => (
          <li key={b.slug}>
            <Link
              href={b.path}
              className="block overflow-hidden rounded-xl border border-border bg-card shadow-sm transition-colors hover:border-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ColourStrip className="h-16" colours={sampleColours(b.paints)} />
              <span className="block px-3.5 pb-3.5 pt-3">
                <span className="block font-medium">{b.brand}</span>
                <span className="block text-[13px] text-muted-foreground">
                  {paintCount(b.paints.length)} · {b.ranges.length} range{b.ranges.length === 1 ? "" : "s"}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
