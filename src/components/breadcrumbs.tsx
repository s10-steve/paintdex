import Link from "next/link";
import { JsonLd } from "./json-ld";

// Keep in sync with `metadataBase` in src/app/layout.tsx.
const BASE_URL = "https://paintdex.app";

export interface Crumb {
  name: string;
  path: string;
}

/** schema.org's version of a trail. Home is added; the last crumb is the page. */
export function BreadcrumbJsonLd({ trail }: { trail: Crumb[] }) {
  return (
    <JsonLd
      data={{
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [{ name: "Home", path: "/" }, ...trail].map((c, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: c.name,
          item: `${BASE_URL}${c.path}`,
        })),
      }}
    />
  );
}

/** The trail above a brand or range page's heading, and its structured data. */
export function Breadcrumbs({ trail }: { trail: Crumb[] }) {
  return (
    <>
      <BreadcrumbJsonLd trail={trail} />
      <nav aria-label="Breadcrumb" className="mb-3 text-[13px] text-muted-foreground">
        <ol className="flex flex-wrap items-center gap-x-1.5">
          {trail.map((c, i) => (
            <li key={c.path} className="flex min-h-6 items-center gap-x-1.5">
              {i > 0 ? <span aria-hidden>›</span> : null}
              {i < trail.length - 1 ? (
                <Link href={c.path} className="hover:text-foreground hover:underline">
                  {c.name}
                </Link>
              ) : (
                <span aria-current="page">{c.name}</span>
              )}
            </li>
          ))}
        </ol>
      </nav>
    </>
  );
}
