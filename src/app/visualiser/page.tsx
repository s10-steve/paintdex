import type { Metadata } from "next";
import { SchemeVisualiser } from "@/components/scheme-visualiser";
import { BROWSE_INDEX_URL } from "@/lib/paints/browse-index";

const TITLE = "Scheme visualiser";
const DESCRIPTION =
  "Plan a miniature paint scheme: group paints by element and see every element's colours as vertical bars, side by side.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/visualiser" },
  // `openGraph` is inherited wholesale from the root layout when a page omits
  // it, so without this a shared /visualiser link previewed as the homepage —
  // its title, and its `url: "/"`. `/paints/[id]` has always done this.
  openGraph: { title: TITLE, description: DESCRIPTION, url: "/visualiser" },
};

export default function VisualiserPage() {
  return (
    <main>
      {/* Preload the paint database so it downloads alongside the JS bundle
          (same cached asset the browse page uses). */}
      <link rel="preload" href={BROWSE_INDEX_URL} as="fetch" />
      {/* The scheme's own name is the heading people see. */}
      <h1 className="sr-only">Scheme visualiser</h1>
      <SchemeVisualiser />
    </main>
  );
}
