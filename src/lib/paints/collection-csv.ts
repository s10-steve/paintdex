/**
 * Turn someone's own list of paints — a CSV, cells copied from a spreadsheet,
 * or lines typed into a box — into catalogue paints.
 *
 * Two steps. `readPaintList` works out what each column is; `matchPaintList`
 * finds the paint each row means. The rule for the second is that **a wrong
 * paint is worse than a missing one**: a pot you don't own, sitting in your
 * list, is only ever found in the shop. So a row is `matched` only when one
 * paint fits. Anything else is `check`, with the possibilities for the user to
 * pick from (and a `guess` when one stands out), or `missing`, with why.
 *
 * Not `catalogue-match.ts`: that recovers a paint our own picker wrote down, so
 * its spelling is ours and nearest colour breaks the ties. Here the spelling is
 * anybody's and there is no colour.
 *
 * Pure, and takes the catalogue as an argument (the `presets.ts` rule).
 */
import type { PaintStatus } from "@/lib/supabase/types";
import { canonicalBrand } from "./brand-aliases";
import { parseDelimited } from "./delimited";
import { rangesOf, type BrowsePaint } from "./types";

/** More rows than any paint list; past it the file is something else. */
export const MAX_LIST_ROWS = 10_000;

export interface ListRow {
  line: number;
  /** The row as written, to show back. */
  text: string;
  name: string;
  brand: string;
  range: string;
  code: string;
  /** Which list the row asked for, or null when it doesn't say. */
  status: PaintStatus | null;
}

export interface PaintList {
  rows: ListRow[];
  /** Rows the file itself says you don't have: "Owned: no", or a quantity of 0. */
  notOwned: number;
}

export type RowMatch =
  | { kind: "matched"; row: ListRow; paint: BrowsePaint }
  | { kind: "check"; row: ListRow; options: BrowsePaint[]; guess: BrowsePaint | null }
  | { kind: "missing"; row: ListRow; reason: "brand" | "paint" };

// ---------------------------------------------------------------- normalising

/**
 * What a name comes down to once spelling habits are out of the way: case,
 * accents, punctuation, spaces, "&"/"and", and the American spellings.
 */
const squash = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&(amp;)?/g, "and")
    .replace(/gray/g, "grey")
    .replace(/color/g, "colour")
    .replace(/[^a-z0-9]/g, "");

/**
 * A product code. Spreadsheets read Vallejo's "70.950" as a number and save
 * "70.95" (or "70,95"), so the lost zeros go back on.
 */
function squashCode(code: string): string {
  const number = /^(\d{2})[.,](\d{1,3})$/.exec(code.trim());
  return number ? number[1] + number[2].padEnd(3, "0") : squash(code);
}

/** What people call the makers, beyond the catalogue's own names. */
const BRAND_NICKNAMES: Readonly<Record<string, string>> = {
  "Citadel Colour": "Warhammer",
  "Games Workshop": "Warhammer",
  "Games Workshop Citadel": "Warhammer",
  GW: "Warhammer",
  AK: "AK Interactive",
  "The Army Painter": "Army Painter",
  TAP: "Army Painter",
  AV: "Vallejo",
  "Acrylicos Vallejo": "Vallejo",
  AMMO: "Mig",
  "AMMO by Mig": "Mig",
  "AMMO by Mig Jimenez": "Mig",
  "AMMO Mig": "Mig",
  "Mig Jimenez": "Mig",
  GSW: "Green Stuff World",
  "Duncan Rhodes Painting Academy": "Duncan Rhodes",
  "Two Thin Coats": "Duncan Rhodes",
  "Monument Hobbies": "Pro Acryl",
  "Monument Pro Acryl": "Pro Acryl",
  "Monument Hobbies Pro Acryl": "Pro Acryl",
  Monument: "Pro Acryl",
  "Privateer Press": "P3",
  "Formula P3": "P3",
};

// ------------------------------------------------------------ reading columns

type Column = "name" | "brand" | "range" | "code" | "list" | "owned" | "wishlist" | "quantity";

const HEADINGS: Readonly<Record<Column, readonly string[]>> = {
  name: ["name", "paint", "paint name", "colour", "colour name", "title"],
  brand: ["brand", "brand name", "manufacturer", "maker", "make", "company"],
  // "Type" because lists of Citadel paints say Base or Shade there.
  range: ["range", "paint range", "line", "product line", "series", "type", "paint type", "set"],
  code: ["code", "product code", "paint code", "colour code", "sku", "ref", "reference", "number", "no", "item number"],
  list: ["list", "status"],
  owned: ["owned", "own", "have", "got", "in collection"],
  wishlist: ["wishlist", "wish list", "wanted", "want", "to buy"],
  quantity: ["quantity", "qty", "count", "amount"],
};

const COLUMN_OF = new Map(
  (Object.entries(HEADINGS) as [Column, readonly string[]][]).flatMap(([column, names]) =>
    names.map((n) => [squash(n), column] as const),
  ),
);

export const TEMPLATE_FILENAME = "paintdex-template.csv";

/**
 * What the examples in the template start with. Rows that still do are skipped,
 * or everyone who left them in would be told they own a Nuln Oil.
 */
const EXAMPLE = "Example: ";

/** A CSV to fill in. Only Name and Brand, or a Code, are needed on a row. */
export const LIST_TEMPLATE = [
  "Name,Brand,Range,Code,List",
  `${EXAMPLE}Nuln Oil,Citadel,Shade,,owned`,
  `${EXAMPLE}Black,Vallejo,Model Color,70.950,wishlist`,
  "",
].join("\r\n");

const OWNED_WORDS = new Set(["owned", "own", "have", "got"]);
const WISHLIST_WORDS = new Set(["wishlist", "wish", "want", "wanted", "tobuy", "buy", "need", "needed"]);
const NO_WORDS = new Set(["", "no", "n", "false", "0", "none"]);

function statusWord(cell: string): PaintStatus | null {
  const word = squash(cell);
  if (OWNED_WORDS.has(word)) return "owned";
  return WISHLIST_WORDS.has(word) ? "wishlist" : null;
}

/** A tick box column: anything but blank or a "no" is a yes, so ✓ and x count. */
const ticked = (cell: string) => {
  const text = cell.trim();
  return /^[✗✘❌☐-]$/u.test(text) ? false : text !== "" && (squash(text) === "" || !NO_WORDS.has(squash(text)));
};

const blankRow = (line: number, cells: string[]): ListRow => ({
  line,
  text: cells.filter(Boolean).join(", "),
  name: "",
  brand: "",
  range: "",
  code: "",
  status: null,
});

/**
 * Work out what each cell is. With headings that's the headings' job; without,
 * each cell is told by what's in it, so "Citadel, Nuln Oil" and "Nuln Oil,
 * Citadel" are both fine.
 */
export function readPaintList(text: string, paints: readonly BrowsePaint[]): PaintList {
  const table = parseDelimited(text);
  if (table.length > MAX_LIST_ROWS) {
    throw new Error(`That list is too long: ${MAX_LIST_ROWS.toLocaleString()} rows at most.`);
  }
  if (table.length === 0) return { rows: [], notOwned: 0 };

  // Usually the first row, but a sheet can have a title above its headings.
  const headingRows = table
    .slice(0, 5)
    .map(({ cells }) => cells.map((c) => COLUMN_OF.get(squash(c))));
  const headed = headingRows.findIndex(
    (h, i) =>
      (h.includes("name") || h.includes("code")) && (i === 0 || h.filter(Boolean).length > 1),
  );
  if (headed < 0) {
    const index = indexOf(paints);
    return { rows: table.map(({ line, cells }) => guessColumns(line, cells, index)), notOwned: 0 };
  }

  const headings = headingRows[headed];
  const rows: ListRow[] = [];
  let notOwned = 0;
  for (const { line, cells } of table.slice(headed + 1)) {
    // The first column of a kind wins, unless it's empty.
    const get = (column: Column) =>
      cells.find((cell, i) => headings[i] === column && cell !== "") ?? "";
    const row = {
      ...blankRow(line, cells),
      name: get("name"),
      brand: get("brand"),
      range: get("range"),
      code: get("code"),
      status: statusWord(get("list")),
    };
    if ((!row.name && !row.code) || row.name.startsWith(EXAMPLE)) continue;

    if (ticked(get("owned"))) row.status = "owned";
    else if (ticked(get("wishlist"))) row.status = "wishlist";
    else if (
      // A checklist of every paint with the owned ones ticked is a common
      // shape, and there a blank means "no", not "unsaid".
      (!row.status && (headings.includes("owned") || headings.includes("wishlist"))) ||
      (row.status !== "wishlist" && /^0+$/.test(get("quantity")))
    ) {
      notOwned++;
      continue;
    }
    rows.push(row);
  }
  return { rows, notOwned };
}

function guessColumns(line: number, cells: string[], index: Index): ListRow {
  const row = blankRow(line, cells);
  const rest: string[] = [];
  for (const cell of cells) {
    if (!cell) continue;
    const status = statusWord(cell);
    if (status && cells.length > 1) row.status ??= status;
    else if (!row.brand && cells.length > 1 && findBrand(cell, index, true)) row.brand = cell;
    else if (!row.code && index.byCode.has(squashCode(cell))) row.code = cell;
    // A lone number is a quantity.
    else if (!/^\d{1,2}$/.test(cell)) rest.push(cell);
  }
  row.name = rest[0] ?? "";
  row.range = rest[1] ?? "";
  // A maker we don't know, rather than a range: "Maroon, Reaper".
  if (!row.brand && row.range && !index.ranges.has(squash(row.range))) row.brand = row.range;
  return row;
}

// ------------------------------------------------------------------- matching

interface Index {
  brands: Map<string, string>;
  ranges: Set<string>;
  byName: Map<string, BrowsePaint[]>;
  /** By code, and by `maker|digits` for "AK 11001", where the letters are the maker. */
  byCode: Map<string, BrowsePaint[]>;
  rangesByBrand: Map<string, Set<string>>;
  byBrand: Map<string, { paint: BrowsePaint; key: string }[]>;
}

function push<T>(map: Map<string, T[]>, key: string, value: T) {
  const list = map.get(key);
  if (list) list.push(value);
  else map.set(key, [value]);
}

/** Module scope and keyed on the array, for the `lab-index.ts` reason. */
const cache = new WeakMap<readonly BrowsePaint[], Index>();

function indexOf(paints: readonly BrowsePaint[]): Index {
  const hit = cache.get(paints);
  if (hit) return hit;

  const index: Index = {
    brands: new Map(),
    ranges: new Set(),
    byName: new Map(),
    byCode: new Map(),
    byBrand: new Map(),
    rangesByBrand: new Map(),
  };
  for (const paint of paints) {
    const key = squash(paint.name);
    index.brands.set(squash(paint.brand), paint.brand);
    const ranges = index.rangesByBrand.get(paint.brand) ?? new Set();
    index.rangesByBrand.set(paint.brand, ranges);
    for (const range of rangesOf(paint)) {
      ranges.add(range);
      index.ranges.add(squash(range));
    }
    push(index.byName, key, paint);
    for (const printed of [paint.code, paint.oldCode]) {
      if (!printed) continue;
      const code = squashCode(printed);
      push(index.byCode, code, paint);
      const digits = code.replace(/^[a-z]+/, "");
      // Four digits or more: "Dark Green 2" isn't Tamiya's TS-2.
      if (digits !== code && digits.length >= 4) push(index.byCode, `${paint.brand}|${digits}`, paint);
    }
    push(index.byBrand, paint.brand, { paint, key });
  }
  for (const [nickname, brand] of Object.entries(BRAND_NICKNAMES)) {
    if (index.byBrand.has(brand)) index.brands.set(squash(nickname), brand);
  }
  cache.set(paints, index);
  return index;
}


/** Whether someone would call `range` that: "Speedpaint 2.0" is "Speedpaint Set 2.0". */
function fitsRange(range: string, called: string): boolean {
  if (squash(range).includes(squash(called))) return true;
  const words = new Set(range.split(/\s+/).map(squash));
  return called.split(/\s+/).map(squash).every((w) => words.has(w));
}

const brandHasRange = (brand: string, called: string, index: Index) =>
  squash(called) !== "" &&
  [...(index.rangesByBrand.get(brand) ?? [])].some((r) => fitsRange(r, called));

/** Paints with this code, from one maker if we know which. */
function withCode(code: string, brand: string | undefined, index: Index): BrowsePaint[] {
  const key = squashCode(code);
  if (!key) return [];
  const exact = (index.byCode.get(key) ?? []).filter((p) => !brand || p.brand === brand);
  if (brand) return exact.length ? exact : (index.byCode.get(`${brand}|${key}`) ?? []);
  // A short bare number (Liquitex's "432") could be anything without a maker.
  return /^\d{1,4}$/.test(key) ? [] : exact;
}

/**
 * A maker, and whatever follows it: "Vallejo Model Color", "Vallejo Acrylics".
 * `strict` wants what follows to be one of their ranges, for telling a maker's
 * cell from a paint's ("Vallejo Black").
 */
function findBrand(text: string, index: Index, strict = false): { brand: string; range: string } | null {
  const key = squash(canonicalBrand(text));
  const exact = index.brands.get(key);
  if (exact) return { brand: exact, range: "" };

  const words = text.trim().split(/\s+/);
  for (let n = words.length - 1; n > 0; n--) {
    const brand = index.brands.get(squash(canonicalBrand(words.slice(0, n).join(" "))));
    const range = words.slice(n).join(" ");
    if (brand && (!strict || brandHasRange(brand, range, index))) return { brand, range };
  }
  return null;
}

/**
 * Take apart a paint written as one phrase: "Vallejo 70.950 Black", "Nuln Oil
 * (Citadel)", "2x Nuln Oil - Citadel". Only for a row that doesn't name its
 * maker, and only words at either end, so a paint's own name is never edited
 * from the middle.
 */
function unpack(row: ListRow, index: Index): ListRow {
  let words = row.name
    .replace(/^(?:[-*•]\s*|\d+[.)]\s+|\d+\s*x\s+)/i, "")
    .replace(/[()[\]]/g, " ")
    .split(/\s+/)
    .filter((w) => /[\p{L}\p{N}&]/u.test(w));
  let { brand, range, code } = row;

  const take = (test: (phrase: string) => boolean, longest: number) => {
    for (let n = Math.min(longest, words.length); n > 0; n--) {
      for (const fromStart of [true, false]) {
        const phrase = (fromStart ? words.slice(0, n) : words.slice(-n)).join(" ");
        if (!test(phrase)) continue;
        words = fromStart ? words.slice(n) : words.slice(0, -n);
        return phrase;
      }
    }
    return "";
  };

  const isBrand = (p: string) => index.brands.has(squash(canonicalBrand(p)));
  brand ||= take(isBrand, 5);
  // Not from a name we know whole: plenty have a number in them (RAL 2005).
  if (!code && !index.byName.has(squash(words.join(" ")))) {
    // Codes turn up mid-phrase too ("Game Color 72.051 Black"). One digit is
    // enough once the maker is known: Tamiya's "XF-1".
    const known = brand ? index.brands.get(squash(canonicalBrand(brand))) : undefined;
    const isCode = (p: string) => /\d/.test(p) && withCode(p, known, index).length > 0;
    const at = words.findIndex(isCode);
    if (at >= 0) code = words.splice(at, 1)[0];
    // Written with a space in it: "RC 055".
    else code = take(isCode, 2);
    // A Vallejo code we haven't got mustn't hide the name beside it.
    if (!code) words = words.filter((w) => !/^\d{2}\.\d{3}$/.test(w));
  }
  // "70.950 Vallejo Black": the maker was behind the code.
  brand ||= take(isBrand, 5);

  const maker = brand ? index.brands.get(squash(canonicalBrand(brand))) : undefined;
  if (!range) {
    const isName = (w: string[]) =>
      named(w.join(" "), index).some((p) => !maker || p.brand === maker);
    const isRange = (w: string[]) =>
      maker ? brandHasRange(maker, w.join(" "), index) : index.ranges.has(squash(w.join(" ")));
    // Only when what's left is one of their paints, or there'd be no telling a
    // range from the first word of a name.
    for (let n = Math.min(5, words.length - 1); n > 0 && !isName(words); n--) {
      const [head, tail] = [words.slice(0, n), words.slice(n)];
      const [front, back] = [words.slice(0, -n), words.slice(-n)];
      if (isName(tail) && isRange(head)) [range, words] = [head.join(" "), tail];
      else if (isName(front) && isRange(back)) [range, words] = [back.join(" "), front];
    }
  }
  return { ...row, name: words.join(" "), brand, range, code };
}

/** Paints with this name, with or without a pot size on it ("Nuln Oil 24ml"). */
const named = (name: string, index: Index): BrowsePaint[] =>
  index.byName.get(squash(name)) ??
  index.byName.get(squash(name.replace(/\b\d+\s*ml\b/gi, ""))) ??
  [];

/** Narrow to a range if any of them are in it: exactly, else by part of its name. */
function inRange(paints: BrowsePaint[], range: string): BrowsePaint[] {
  const want = squash(range);
  if (!want) return paints;
  const exact = paints.filter((p) => rangesOf(p).some((r) => squash(r) === want));
  if (exact.length) return exact;
  const partly = paints.filter((p) => rangesOf(p).some((r) => fitsRange(r, range)));
  return partly.length ? partly : paints;
}

/**
 * The one that stands out when several fit: the only current brush-on pot. A
 * list that says "Abaddon Black" almost never means the spray, and would have
 * said so.
 */
function likeliest(paints: BrowsePaint[]): BrowsePaint | null {
  const usual = paints.filter((p) => !p.discontinued && p.format === "brush");
  return usual.length === 1 ? usual[0] : null;
}

/** Edit distance, given up on once it passes `max`. */
function within(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return Infinity;
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      current[j] = Math.min(
        previous[j] + 1,
        current[j - 1] + 1,
        previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
    if (Math.min(...current) > max) return Infinity;
    previous = current;
  }
  return previous[b.length] <= max ? previous[b.length] : Infinity;
}

const MAX_SUGGESTIONS = 6;

/** Paints whose name is a slip of the keyboard away, closest first. */
function misspelt(name: string, brand: string, index: Index): BrowsePaint[] {
  const key = squash(name);
  // Short names are all a letter or two from each other: Red, Rust, Bone.
  const max = key.length < 5 ? 0 : key.length < 9 ? 1 : 2;
  if (max === 0) return [];
  return (index.byBrand.get(brand) ?? [])
    .map(({ paint, key: other }) => ({ paint, distance: within(key, other, max) }))
    .filter((c) => c.distance <= max)
    .sort((a, b) => a.distance - b.distance)
    .slice(0, MAX_SUGGESTIONS)
    .map((c) => c.paint);
}

function matchRow(original: ListRow, index: Index): RowMatch {
  let row = original;
  // The name as written comes first: some paints have a maker's word in them.
  if (!row.brand && named(row.name, index).length === 0) row = unpack(row, index);

  const found = row.brand ? findBrand(row.brand, index) : null;
  if (row.brand && !found) return { kind: "missing", row: original, reason: "brand" };
  const brand = found?.brand;
  const range = found?.range || row.range;

  const name = squash(row.name);
  const byName = named(row.name, index).filter((p) => !brand || p.brand === brand);
  const byCode = withCode(row.code, brand, index);

  const settle = (options: BrowsePaint[]): RowMatch =>
    options.length === 1
      ? { kind: "matched", row: original, paint: options[0] }
      : { kind: "check", row: original, options, guess: likeliest(options) };

  if (byCode.length) {
    const agreed = name ? byCode.filter((p) => byName.includes(p)) : byCode;
    // Liquitex reuses a colour's code and name across ranges.
    if (agreed.length) return settle(inRange(agreed, range));
    // The code says one paint and the name says something else. When the name
    // is nothing we know it's a rename or another spelling, so the code is the
    // guess; when it's a different paint, only the user can say which is right.
    const options = [...new Set([...byCode, ...inRange(byName, range)])];
    return {
      kind: "check",
      row: original,
      options,
      guess: byCode.length === 1 && byName.length === 0 ? byCode[0] : null,
    };
  }

  if (byName.length) {
    const options = inRange(byName, range);
    // They named one of this maker's ranges and the paint isn't in it.
    const elsewhere =
      brand !== undefined &&
      brandHasRange(brand, range, index) &&
      !options.some((p) => rangesOf(p).some((r) => fitsRange(r, range)));
    if (elsewhere) return { kind: "check", row: original, options, guess: null };
    // Without a maker, one match is only the one we happen to stock.
    if (!brand && options.length === 1) {
      return { kind: "check", row: original, options, guess: options[0] };
    }
    return settle(options);
  }

  const options = brand && name ? misspelt(row.name, brand, index) : [];
  if (options.length) return { kind: "check", row: original, options, guess: null };
  return { kind: "missing", row: original, reason: "paint" };
}

export function matchPaintList(
  rows: readonly ListRow[],
  paints: readonly BrowsePaint[],
): RowMatch[] {
  const index = indexOf(paints);
  return rows.map((row) => matchRow(row, index));
}

/**
 * What to save, given the paint chosen for each row (null to leave one out).
 *
 * A paint on two rows is saved once, and a paint you own stays owned: a
 * shopping list that mentions one shouldn't take it off your shelf. Paints
 * already where they'd be put are left out, so the count is what will change.
 */
export function planImport(
  chosen: readonly { paint: BrowsePaint | null; status: PaintStatus | null }[],
  fallback: PaintStatus,
  current: ReadonlyMap<string, PaintStatus>,
): { entries: { paintId: string; status: PaintStatus }[]; already: number } {
  const wanted = new Map<string, PaintStatus>();
  for (const { paint, status } of chosen) {
    if (!paint || wanted.get(paint.id) === "owned") continue;
    wanted.set(paint.id, status ?? fallback);
  }
  const entries = [...wanted]
    .filter(([id, status]) => current.get(id) !== "owned" && current.get(id) !== status)
    .map(([paintId, status]) => ({ paintId, status }));
  return { entries, already: wanted.size - entries.length };
}
