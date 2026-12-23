"use client";

import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { importSchemeObject } from "@/lib/scheme/io";
import {
  clearStoredScheme,
  readLocalDoc,
  writeLocalDoc,
  SCHEME_STORE_KEY,
  type SchemeBinding,
} from "@/lib/scheme/local-store";
import { uid } from "@/lib/scheme/uid";
import { emptyScheme, type Scheme } from "@/lib/scheme/types";
import type { WheelMode } from "@/lib/scheme/wheel";

export { SCHEME_STORE_KEY };

export type LocalScheme = {
  /** The scheme being edited. */
  scheme: Scheme;
  setScheme: Dispatch<SetStateAction<Scheme>>;
  /**
   * Bar-blending view preference — persisted locally, but never part of a saved
   * scheme. Defaults off: the banded view shows each paint as a discrete step,
   * which reads as a recipe rather than a gradient.
   */
  blend: boolean;
  setBlend: Dispatch<SetStateAction<boolean>>;
  /** Which dots the colour wheel shows: a view preference, stored like `blend`. */
  wheel: WheelMode;
  setWheel: Dispatch<SetStateAction<WheelMode>>;
  /**
   * Which saved row this tab's document belongs to — **this tab's**, held in
   * memory. Owned by `useSchemeSync`, which is the only thing that sets it; it
   * lives here so it is persisted in the same write as the scheme it describes.
   */
  binding: SchemeBinding | null;
  setBinding: Dispatch<SetStateAction<SchemeBinding | null>>;
  /** False during SSR and the first render; gates everything client-only. */
  mounted: boolean;
};

/**
 * The visualiser's working scheme, backed by `localStorage`.
 *
 * This layer is *always* on, even for signed-in users: it's the anonymous
 * fallback and the source the account sync migrates from on first login. The
 * account layer lives in `useSchemeSync`, which shares this `scheme`/`setScheme`
 * pair rather than keeping a second copy.
 *
 * The stored document is a **snapshot of this tab** for the next page load: it
 * is read once, at mount, and from then on this tab's own state is the truth.
 * The scheme, the view preferences and the binding are written together, in one
 * effect, so the snapshot always describes one tab at one moment. Other tabs
 * write the same key; whichever wrote last is what a reload restores, which is
 * coherent either way — what can't happen is a scheme from one tab paired with
 * a binding from another. See `@/lib/scheme/local-store` for what that cost.
 */
export function useLocalScheme(): LocalScheme {
  const [scheme, setScheme] = useState<Scheme>(() => emptyScheme());
  const [blend, setBlend] = useState(false);
  const [wheel, setWheel] = useState<WheelMode>("elements");
  const [binding, setBinding] = useState<SchemeBinding | null>(null);
  const [mounted, setMounted] = useState(false);

  // Restore after mount: localStorage is client-only, so reading it during SSR
  // would hydrate-mismatch — hence the mount gate and the state-in-effect.
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    setMounted(true);
    try {
      const stored = readLocalDoc();
      if (stored.scheme) {
        // Route restored data through the same sanitiser the file-import path
        // uses, so a corrupted shape can't reach `.map(...)` during render and
        // white-screen the page — it throws here and we fall back to the seed.
        const restored = importSchemeObject(stored.scheme, uid);
        if (typeof stored.scheme.title === "string") restored.title = stored.scheme.title;
        setScheme(restored);
      }
      if (typeof stored.blend === "boolean") setBlend(stored.blend);
      if (stored.wheel) setWheel(stored.wheel);
      // Only alongside the scheme it describes: a binding without its document
      // would claim the blank seed was that row's content.
      if (stored.scheme) setBinding(stored.binding);
    } catch {
      // The stored scheme is unusable, so the editor stays on the blank seed,
      // with no binding: keeping one would claim the empty seed was row X's
      // content, and the next sign-in would flush a blank scheme over row X.
      clearStoredScheme();
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  // Autosave. Stays on when signed in, per the note above. One write of the
  // whole snapshot — never a patch merged into whatever another tab left there.
  useEffect(() => {
    if (!mounted) return;
    writeLocalDoc({ scheme, blend, wheel, binding });
  }, [scheme, blend, wheel, binding, mounted]);

  return { scheme, setScheme, blend, setBlend, wheel, setWheel, binding, setBinding, mounted };
}
