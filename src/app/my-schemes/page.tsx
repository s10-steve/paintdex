import type { Metadata } from "next";
import { SchemesManager } from "@/components/profile/schemes-manager";
import { getPaintById } from "@/lib/paints/load";
import { resolvePresets } from "@/lib/scheme/presets";

export const metadata: Metadata = {
  title: "My schemes",
  description: "Manage your saved paint schemes: rename, duplicate, delete and share.",
  alternates: { canonical: "/my-schemes" },
  // Personal, per-user page — nothing to index.
  robots: { index: false, follow: false },
};

/** One each of blue, red and metal, so the three are easy to tell apart. */
const EXAMPLES = ["ultramarines", "blood-angels", "necrons"];

export default function MySchemesPage() {
  // Resolved at build time, as on the homepage, so the catalogue stays out of
  // the client bundle.
  const examples = resolvePresets(getPaintById).filter((p) => EXAMPLES.includes(p.slug));
  return (
    <main className="mx-auto max-w-6xl px-4 py-6">
      <SchemesManager examples={examples} />
    </main>
  );
}
