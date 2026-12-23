"use client";

/**
 * What an empty scheme shows in place of the editor: name a first element, or
 * open one of the curated examples. It replaced three paragraphs explaining
 * elements, roles and ordering, which an example shows.
 */
import { useId, useMemo, useState } from "react";
import type { BrowsePaint } from "@/lib/paints/types";
import { displayHex } from "@/lib/scheme/mix";
import { resolvePresets, type PresetPaintData } from "@/lib/scheme/presets";
import type { Scheme } from "@/lib/scheme/types";

export function SchemeStarter({
  dbPaints,
  loadError,
  onAddElement,
  onExample,
}: {
  dbPaints: BrowsePaint[] | null;
  loadError: boolean;
  onAddElement: (name: string) => void;
  onExample: (example: Scheme) => void;
}) {
  const [name, setName] = useState("");
  const inputId = useId();
  const examples = useMemo(() => {
    const byId = new Map<string, PresetPaintData>((dbPaints ?? []).map((p) => [p.id, p]));
    return resolvePresets((id) => byId.get(id));
  }, [dbPaints]);

  return (
    <div className="flex flex-col gap-3.5">
      <form
        className="rounded-xl border border-border bg-card p-4 shadow-sm"
        onSubmit={(e) => {
          e.preventDefault();
          onAddElement(name.trim() || "Armour");
        }}
      >
        <label htmlFor={inputId} className="mb-2.5 block text-[15px] font-semibold">
          First element
        </label>
        <div className="flex gap-2">
          <input
            id={inputId}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Armour"
            className="h-10 min-w-0 flex-1 rounded-lg border border-input bg-background px-3 text-base outline-none focus:border-primary focus:ring-2 focus:ring-accent sm:text-sm"
          />
          <button
            type="submit"
            className="h-10 flex-none rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:opacity-90"
          >
            Add
          </button>
        </div>
      </form>

      <section
        aria-label="Examples"
        className="rounded-xl border border-border bg-card px-1.5 pb-1.5 pt-3.5 shadow-sm"
      >
        <h2 className="mb-1.5 px-2.5 text-[13px] font-medium text-muted-foreground">
          Or open an example
        </h2>
        <ul>
          {examples.map(({ slug, title, elements }) => (
            <li key={slug}>
              <button
                type="button"
                // Until the catalogue is in, these are the presets' fallback
                // colours, and they'd be saved without product codes.
                disabled={!dbPaints && !loadError}
                onClick={() => onExample({ title, elements })}
                className="flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-[13.5px] transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span
                  aria-hidden
                  className="flex h-6 w-16 flex-none overflow-hidden rounded-md ring-1 ring-inset ring-black/10"
                >
                  {elements.slice(0, 5).map((e) => (
                    <i
                      key={e.id}
                      className="flex-1"
                      style={{ background: displayHex(e.paints[0]) }}
                    />
                  ))}
                </span>
                {title}
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
