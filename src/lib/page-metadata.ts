import type { Metadata } from "next";

/**
 * A public page's title, description, canonical URL and link preview.
 *
 * Next.js replaces the root layout's `openGraph` and `twitter` objects whole
 * rather than merging them, so a page that sets a title has to repeat the
 * image, and one that leaves `twitter` out is previewed with the homepage's.
 */
export function pageMetadata({
  title,
  description,
  path,
}: {
  title: string;
  description: string;
  path: string;
}): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      siteName: "Paintdex",
      title,
      description,
      url: path,
      images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "Paintdex" }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ["/og-image.png"],
    },
  };
}
