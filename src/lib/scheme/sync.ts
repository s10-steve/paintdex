/**
 * Pure decision logic for reconciling the editor's current (localStorage)
 * scheme with a user's saved schemes at sign-in. Kept out of the React
 * component so it can be unit-tested (see `test/scheme.test.ts`).
 */
import { importSchemeObject, toExportShape } from "./io";
import type { SchemeBinding } from "./local-store";
import { MAX_SCHEME_TITLE, type Scheme } from "./types";
import { uid } from "./uid";
import type { SchemeRow } from "@/lib/supabase/types";

/**
 * A stable, order-independent JSON string for a scheme or a stored export
 * shape. Postgres `jsonb` does not preserve key order, so we can't compare raw
 * `JSON.stringify` output; routing both sides through `importSchemeObject` →
 * `toExportShape` normalises structure, key order and runtime ids away.
 *
 * A blank title stays blank. The importer names a title-less *file* "Imported
 * scheme", and letting that through here made every untitled scheme look renamed
 * next to its row, which stores "Untitled scheme".
 */
export function canonicalScheme(data: unknown): string {
  const scheme = importSchemeObject(data, () => "x");
  if ((data as { title?: unknown }).title === "") scheme.title = "";
  return JSON.stringify(toExportShape(scheme));
}

/** True when a scheme is more than the blank seed (has elements or a title). */
export function schemeHasContent(s: Scheme): boolean {
  return s.elements.length > 0 || s.title.trim() !== "";
}

/**
 * What to do with the editor's current scheme when the user signs in, given the
 * `data` of their already-saved schemes (most-recent first):
 *
 * - `"adopt-local"` — save the current scheme as a new row. Used for a
 *   brand-new user, and (the important case) for a returning user who built
 *   something while signed out that isn't already saved — so that work is
 *   preserved instead of being silently overwritten.
 * - `"load-latest"` — the current scheme is blank or already saved, so just
 *   load the most-recently-updated saved scheme into the editor.
 */
export function planSignInScheme(
  savedData: unknown[],
  local: Scheme,
): "adopt-local" | "load-latest" {
  if (savedData.length === 0) return "adopt-local";
  if (!schemeHasContent(local)) return "load-latest";
  const localCanon = canonicalScheme(local);
  const alreadySaved = savedData.some((d) => {
    try {
      return canonicalScheme(d) === localCanon;
    } catch {
      return false;
    }
  });
  return alreadySaved ? "load-latest" : "adopt-local";
}

/** The title a row stores for a blank one — `title || "Untitled scheme"`. */
const UNTITLED = "Untitled scheme";

/**
 * The title for a copy of a scheme, kept within the column's limit: the suffix
 * on a title already at the limit would have the insert refused every time.
 */
export function copyTitle(title: string): string {
  const suffix = " (copy)";
  const base = (title || UNTITLED)
    .slice(0, MAX_SCHEME_TITLE - suffix.length)
    // Not half an emoji: Postgres refuses a lone surrogate.
    .replace(/[\uD800-\uDBFF]$/, "");
  return base + suffix;
}

/**
 * The scheme a row holds, as the editor would show it.
 *
 * The title comes from the **column**, not from `data.title`: a rename on
 * `/my-schemes` writes the column alone, so `data.title` can lag behind it until
 * the next autosave. Every comparison against a row goes through here so the
 * two never get compared against each other by mistake.
 */
export function rowScheme(row: Pick<SchemeRow, "data" | "title">, newId: () => string = uid): Scheme {
  const s = importSchemeObject(row.data, newId);
  s.title = row.title;
  return s;
}

/**
 * The two parts of a scheme that can change independently, each in canonical
 * form. Merging works at this grain: a rename on one device and an edit to the
 * elements on another are both kept, while two different edits to the elements
 * are a conflict. Element-level merging would resolve more, but it would also
 * have to decide what "the same element" means across two copies with no stable
 * ids, and a wrong guess there writes a blend nobody made.
 *
 * Titles are compared as stored: a blank title is saved as "Untitled scheme",
 * so without this a scheme with no name would look renamed on every reload.
 */
type Parts = { title: string; elements: string };
const FIELDS = ["title", "elements"] as const;

function partsOfCanon(canon: string): Parts {
  const shape = JSON.parse(canon) as { title?: unknown; elements?: unknown };
  const title = typeof shape.title === "string" ? shape.title : "";
  return { title: title.trim() || UNTITLED, elements: JSON.stringify(shape.elements ?? []) };
}

const partsOf = (s: Scheme): Parts => partsOfCanon(canonicalScheme(s));

/**
 * What to do with the editor's document when the user's saved schemes arrive —
 * on sign-in, on a reload, on the tab-focus refetch, and when a save is refused
 * because the row has moved on.
 *
 * With a binding, identity is known (see `./local-store.ts`), so the answer
 * never depends on comparing content against every saved row — which is what
 * used to duplicate a scheme renamed on another device and resurrect one deleted
 * on another device. Without a usable binding it defers to `planSignInScheme`
 * unchanged: that's the signed-out case, and its guarantee (work built signed
 * out is adopted as a NEW row, never overwritten) is unaffected.
 *
 * With a binding, it is a three-way merge. `binding.syncedCanon` is the
 * **base** — the last copy this editor and the server agreed on — and each of
 * the scheme's parts is taken from whichever side changed it since:
 *
 * | local vs base | server vs base | result                                    |
 * | ------------- | -------------- | ----------------------------------------- |
 * | same          | same           | `in-sync` — nothing to do                 |
 * | same          | changed        | `load-row` — take the server's copy       |
 * | changed       | same           | `keep-local` — push the unflushed edits   |
 * | changed       | changed        | `merged` per part, or `conflict` if both  |
 * |               |                | sides changed the same part differently   |
 *
 * The row before last was "changed, changed" resolved as `keep-local`: unflushed
 * edits from a tab closed mid-save were pushed over whatever another device had
 * saved since, and that device's work vanished without a word. Nothing in the
 * old binding could tell "the server is as we left it" from "the server moved
 * on"; the base can.
 *
 * `binding.version` makes "server vs base" exact when it is known: the server
 * bumps a row's version on every content change, so an equal version means the
 * row is byte-for-byte what we last synced. A binding written before versions
 * existed has none, and falls back to comparing content.
 *
 * `binding.sentCanon` is a save whose answer never came. If the row holds
 * exactly that, the server's change was our own, so it *is* the base — without
 * this, a dropped response turned the next edit into a conflict with yourself.
 */
export type ReloadPlan =
  /** Both sides agree. Record the row's version; leave the editor alone. */
  | { kind: "in-sync"; row: SchemeRow }
  /** The bound row exists and we have nothing unflushed: take the server's copy. */
  | { kind: "load-row"; row: SchemeRow }
  /**
   * The editor holds edits that never reached the server, and the server hasn't
   * changed since we last synced. Keep them; the autosave pushes them to the
   * same row, based on `row.version`.
   */
  | { kind: "keep-local"; row: SchemeRow }
  /**
   * Both sides changed, but different parts. `scheme` is the combination: show
   * it, and push it based on `row.version`.
   */
  | { kind: "merged"; row: SchemeRow; scheme: Scheme }
  /**
   * Both sides changed the same part differently. Nothing may be written until
   * the user chooses — see `useSchemeSync`'s `conflict`.
   */
  | { kind: "conflict"; row: SchemeRow }
  /**
   * The rows are older than what this editor already knows (a fetch that was
   * overtaken by one of our own saves). Act on nothing.
   */
  | { kind: "stale" }
  /**
   * The bound row is gone (deleted on another device). `id` is the row that went
   * — carried here so the caller doesn't have to re-derive it from a binding it
   * only knows is present because of how this branch is reached. `next` is the
   * row to open instead, or null if the account has none left. Never
   * "adopt-local": that is precisely the branch that used to undo the delete.
   */
  | { kind: "deleted-elsewhere"; id: string; next: SchemeRow | null }
  /** No usable binding — `planSignInScheme`'s answer, unchanged. */
  | { kind: "adopt-local" }
  | { kind: "load-latest" };

export function planReload({
  rows,
  binding,
  local,
  userId,
  newId = uid,
}: {
  /** The user's saved schemes, most-recently-updated first. */
  rows: SchemeRow[];
  binding: SchemeBinding | null;
  local: Scheme;
  userId: string;
  /** Ids for a merged scheme's elements and paints, when they come from the row. */
  newId?: () => string;
}): ReloadPlan {
  // A binding from a different account (a shared browser) says nothing about
  // this user's rows — treating its id as missing would announce a deletion
  // that never happened.
  if (!binding || binding.userId !== userId) {
    return { kind: planSignInScheme(rows.map((r) => r.data), local) };
  }
  const row = rows.find((r) => r.id === binding.id);
  if (!row) return { kind: "deleted-elsewhere", id: binding.id, next: rows[0] ?? null };
  if (binding.version !== undefined && row.version < binding.version) return { kind: "stale" };

  let base: Parts, mine: Parts, theirs: Parts, server: Scheme;
  try {
    base = partsOfCanon(binding.syncedCanon);
    mine = partsOf(local);
    server = rowScheme(row, newId);
    theirs = partsOf(server);
    if (binding.sentCanon !== undefined) {
      const sent = partsOfCanon(binding.sentCanon);
      if (FIELDS.every((f) => sent[f] === theirs[f])) base = sent;
    }
  } catch {
    // An unreadable row or base. Don't guess, and above all don't write: the
    // user gets to choose, with "keep both" as a way out that loses nothing.
    return { kind: "conflict", row };
  }
  const serverUnchanged = binding.version !== undefined && row.version === binding.version;

  const take: Record<(typeof FIELDS)[number], "local" | "server"> = {
    title: "local",
    elements: "local",
  };
  let fromServer = false;
  let toPush = false;
  for (const f of FIELDS) {
    const theyChanged = !serverUnchanged && theirs[f] !== base[f];
    const iChanged = mine[f] !== base[f];
    if (theyChanged && iChanged && mine[f] !== theirs[f]) return { kind: "conflict", row };
    if (theyChanged && !iChanged) {
      take[f] = "server";
      fromServer = true;
    } else if (iChanged && (serverUnchanged || mine[f] !== theirs[f])) {
      toPush = true;
    }
  }

  if (!fromServer) return toPush ? { kind: "keep-local", row } : { kind: "in-sync", row };
  if (!toPush) return { kind: "load-row", row };
  // Built from the side each part came from, so the editor's own ids survive for
  // whichever part is local — a merge shouldn't remount the rows being typed in.
  const scheme: Scheme = {
    title: take.title === "server" ? server.title : local.title,
    elements: take.elements === "server" ? server.elements : local.elements,
  };
  return { kind: "merged", row, scheme };
}
