"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useBrowseIndex } from "@/hooks/use-browse-index";
import { PaintSearchBox } from "./paint-search-box";

/** The homepage search: a suggestion opens its paint, anything else searches `/paints`. */
export function HomeSearch() {
  const router = useRouter();
  const { paints, loadError } = useBrowseIndex();
  const [query, setQuery] = useState("");

  return (
    <form
      action="/paints"
      method="get"
      className="mx-auto mt-7 flex max-w-[600px] gap-2"
    >
      <PaintSearchBox
        variant="home"
        value={query}
        onChange={setQuery}
        onPick={(p) => router.push(`/paints/${p.id}`)}
        paints={paints}
        loadError={loadError}
      />
      <button
        type="submit"
        className="rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground hover:opacity-90"
      >
        Search
      </button>
    </form>
  );
}
