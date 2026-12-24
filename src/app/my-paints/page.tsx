import type { Metadata } from "next";
import { PaintsManager } from "@/components/profile/paints-manager";

export const metadata: Metadata = {
  title: "My paints",
  description: "The paints you own, and your wishlist.",
  alternates: { canonical: "/my-paints" },
  // Personal, per-user page — nothing to index.
  robots: { index: false, follow: false },
};

export default function MyPaintsPage() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-6">
      <PaintsManager />
    </main>
  );
}
