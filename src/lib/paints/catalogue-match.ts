import { ciede2000, hexToLab } from "@/lib/color";
import { canonicalBrand } from "./brand-aliases";
import { rangesOf, type BrowsePaint } from "./types";

/**
 * Recover a catalogue id for a paint in a scheme: by the maker's code when it
 * has one, otherwise by name and maker.
 *
 * The visualiser needs this because **a `SchemePaint` has no catalogue id**. Its
 * `id` is an ephemeral React key: `toExportShape` strips it, `importSchemeObject`
 * mints a fresh one, and `add-paint.tsx` discards `BrowsePaint.id` at the moment
 * a paint is added. Even `presets.ts`, which stores real catalogue ids, resolves
 * them to a name/brand/range/hex/code and throws the id away. So the only route
 * from a saved scheme back to the catalogue is to match on what survived.
 *
 * What survives includes the maker's product code, for paints picked since it
 * was added and makers whose codes we have. It is stored where our own id isn't
 * because it's printed on the bottle: it outlives a rename by the maker, a
 * change to our ids, and a scheme exported to a file. Everything else — older
 * schemes, Warhammer, Scale 75 — still goes by name.
 */

/** The fields a scheme paint actually carries. */
export interface CatalogueQuery {
  name: string;
  brand: string;
  range: string;
  /** The maker's product code. Tried first. */
  code?: string;
  /** Only a tie-break between paints that share a name — see `closest`. */
  hex?: string;
  custom?: boolean;
}

const norm = (s: string) => s.trim().toLowerCase();
/**
 * Brands go through `canonicalBrand` first: a scheme saved before Citadel became
 * Warhammer still says "Citadel", and its document is deliberately left alone —
 * rewriting it would make it unequal to its `syncedCanon` and set off an
 * autosave for every signed-in user who owns one.
 */
const brandKey = (brand: string) => norm(canonicalBrand(brand));

/**
 * `brand|range|name` and `brand|name`. Two keys, because a paint sold in more
 * than one range can be recorded under either — `Paint.range` is the *primary*
 * line while `ranges` holds the rest, and a scheme saved from one and compared
 * against the other would miss on the narrow key alone.
 *
 * Hex is deliberately not part of either key. Paint hexes are best-effort and do
 * get corrected — that's why `presets.test.ts` refuses to assert its fallback
 * hexes match the catalogue — so keying on colour would silently break every
 * older scheme the day a correction landed. It only breaks ties: see `closest`.
 */
const wideKey = (brand: string, name: string) => `${brandKey(brand)}|${norm(name)}`;
const narrowKey = (brand: string, range: string, name: string) =>
  `${brandKey(brand)}|${norm(range)}|${norm(name)}`;

const codeKey = (brand: string, code: string) => `${brandKey(brand)}|${norm(code)}`;

interface Index {
  code: Map<string, BrowsePaint[]>;
  narrow: Map<string, BrowsePaint[]>;
  wide: Map<string, BrowsePaint[]>;
}

/** Append `p` under `key`, once — `ranges` usually repeats the primary range. */
function add(map: Map<string, BrowsePaint[]>, key: string, p: BrowsePaint) {
  const list = map.get(key);
  if (!list) map.set(key, [p]);
  else if (!list.includes(p)) list.push(p);
}

/**
 * Pick between paints the key can't tell apart, by nearest colour.
 *
 * A brand, range and name don't always name one paint: Vallejo Model Color has
 * two called "Dark Blue Grey", 70.904 (pale) and 70.867 (near-black), and about
 * a dozen other pairs exist. Taking the first put the wrong pot on the wishlist.
 * A code settles it for paints that carry one; for every scheme saved before
 * codes, the hex was copied from the exact record picked and does the same job.
 * Nearest rather than equal, so a corrected hex still
 * lands on the right one. With no usable hex, or a tie, the first wins.
 */
function closest(candidates: BrowsePaint[] | undefined, hex?: string): BrowsePaint | null {
  if (!candidates) return null;
  if (candidates.length === 1 || !hex) return candidates[0];
  try {
    const target = hexToLab(hex);
    let best = candidates[0];
    let bestDistance = Infinity;
    for (const p of candidates) {
      const distance = ciede2000(target, hexToLab(p.hex));
      if (distance < bestDistance) {
        best = p;
        bestDistance = distance;
      }
    }
    return best;
  } catch {
    // A malformed hex can't break the tie; that's no reason to lose the match.
    return candidates[0];
  }
}

/**
 * Memoized per array, at module scope, for the `lab-index.ts` reason: a
 * `useMemo` dies with its component, and this is read once per layer row — so a
 * per-component index would rebuild a 5,000-entry map for every row of every
 * scheme, every mount. Keyed on the array's identity, which is stable because
 * `fetchBrowseIndex` hands the same cached array to every caller. A `WeakMap` so
 * a test fixture or a mocked hook gets its own entry and can still be collected.
 */
const cache = new WeakMap<readonly BrowsePaint[], Index>();

function indexOf(paints: readonly BrowsePaint[]): Index {
  const hit = cache.get(paints);
  if (hit) return hit;

  const code = new Map<string, BrowsePaint[]>();
  const narrow = new Map<string, BrowsePaint[]>();
  const wide = new Map<string, BrowsePaint[]>();
  for (const p of paints) {
    if (p.code) add(code, codeKey(p.brand, p.code), p);
    if (p.oldCode) add(code, codeKey(p.brand, p.oldCode), p);
    add(narrow, narrowKey(p.brand, p.range, p.name), p);
    for (const range of p.ranges ?? []) add(narrow, narrowKey(p.brand, range, p.name), p);
    add(wide, wideKey(p.brand, p.name), p);
  }

  const index = { code, narrow, wide };
  cache.set(paints, index);
  return index;
}

/**
 * The catalogue record for a scheme paint, or `null` when there isn't one.
 *
 * `null` is a normal answer, not a failure, and callers render no control for
 * it. Three ways to get it: a hand-entered custom colour (there is no catalogue
 * paint to add), a catalogue that hasn't loaded yet, and a paint with no code
 * whose name or brand has changed since the scheme was saved. All three fail in the safe
 * direction — a missing button, never a wrong one.
 */
function cataloguePaint(
  paint: CatalogueQuery,
  paints: readonly BrowsePaint[] | null,
): BrowsePaint | null {
  if (!paints || paints.length === 0) return null;
  // Mirrors `isCustomColour` in `scheme/types.ts` without importing it: this
  // module must stay free of scheme types, so `paints/` doesn't gain a
  // dependency on `scheme/` for one boolean.
  if (paint.custom && (!paint.brand || paint.brand === "custom")) return null;
  if (!paint.name || !paint.brand) return null;

  const { code, narrow, wide } = indexOf(paints);
  const byName =
    narrow.get(narrowKey(paint.brand, paint.range, paint.name)) ??
    wide.get(wideKey(paint.brand, paint.name));

  // A code isn't quite unique in our data (Army Painter's WP1405 is on two
  // paints), so among several the name decides, then the colour. A code we no
  // longer have falls through to the name: codes get corrected too.
  const coded = paint.code ? code.get(codeKey(paint.brand, paint.code)) : undefined;
  if (!coded) return closest(byName, paint.hex);

  const agreed = coded.filter((p) => norm(p.name) === norm(paint.name));
  if (agreed.length) {
    // Liquitex numbers a colour, not a bottle: Heavy Body and Acrylic Ink
    // Titanium White are both 432, so the range has to separate them.
    const inRange = agreed.filter((p) => rangesOf(p).some((r) => norm(r) === norm(paint.range)));
    return closest(inRange.length ? inRange : agreed, paint.hex);
  }

  // The code and the name point at different paints. Either the maker renamed
  // this one and reused its name, or we corrected a code that was on the wrong
  // record. The colour tells those apart; the code comes first, so it wins a tie.
  return closest([...coded, ...(byName ?? [])], paint.hex);
}

/** Just the id of `cataloguePaint`, for the collection, which stores nothing else. */
export const cataloguePaintId = (
  paint: CatalogueQuery,
  paints: readonly BrowsePaint[] | null,
): string | null => cataloguePaint(paint, paints)?.id ?? null;

/**
 * The product code to *show* for a scheme paint. Display only — never write it
 * back: schemes saved before codes existed are deliberately not backfilled.
 *
 * The matched record's code comes first, so what's shown is the paint the
 * collection toggle beside it adds; the saved one covers a paint that has left
 * the catalogue, or a catalogue that hasn't loaded.
 */
export const paintCode = (
  paint: CatalogueQuery,
  paints: readonly BrowsePaint[] | null,
): string | undefined => cataloguePaint(paint, paints)?.code || paint.code;
