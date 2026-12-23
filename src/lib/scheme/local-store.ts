/**
 * The visualiser's `localStorage` document — one owner for the key, the shape,
 * and every read/write of it.
 *
 * The stored payload is `{ scheme, blend, wheel, binding }`. `blend` and `wheel`
 * are view preferences, kept here because they are never part of a scheme. The
 * **binding** is what makes multi-device editing safe: it records which saved
 * row the document came
 * from, so the app never has to *guess* that from the content.
 *
 * Guessing is what the three My-schemes bugs were. `planSignInScheme` matches by
 * canonical content, and `title` is part of that content, so a scheme renamed on
 * another device (or deleted on another device) stopped matching anything saved
 * and was re-inserted as a brand-new row. With a binding, "which row is this?"
 * is a fact, not an inference — see `planReload` in `./sync.ts`.
 *
 * `syncedCanon` is the canonical form of what we last *successfully* wrote to,
 * or loaded from, that row, and `version` is the row's version at that moment.
 * Together they are the **base** of a three-way merge: `planReload` compares the
 * document and the server's copy against them to tell "I have unflushed edits"
 * from "someone else saved since" — and to notice when it is both. Comparing
 * timestamps instead would be unsound: `updated_at` comes from the server's
 * `now()`, and the client's clock is its own.
 *
 * **This is a snapshot for the next page load, not shared state.** Every
 * visualiser tab in a browser writes this one key, so what it holds at any
 * moment is whichever tab wrote last. A tab therefore reads it exactly once, at
 * mount, to restore itself, and from then on its binding lives in its own
 * memory (`useLocalScheme`). v0.17.1 read the binding back from here on every
 * tab focus: one tab opening "Death Guard" re-pointed a second tab, editing
 * "Raptors", at the Death Guard row — and the second tab's autosave wrote
 * Raptors over it. For the same reason the document and its binding are only
 * ever written together, by one tab, as one `writeLocalDoc`: written as two
 * patches from two tabs, a reload could pair one tab's scheme with the other's
 * binding, which is the same overwrite by a different road.
 *
 * Everything here is lazy and defensive: no module-level `localStorage` access
 * (the pages are statically prerendered), and a corrupt or half-written payload
 * degrades to "no document" / "no binding" rather than throwing into a render.
 */
import { emptyScheme, type Scheme } from "./types";
import type { WheelMode } from "./wheel";

/** localStorage key holding the visualiser's working scheme. */
export const SCHEME_STORE_KEY = "paintdex-scheme-v1";

/**
 * The saved row a local document belongs to. `userId` is stored so a second
 * account signing in on a shared browser falls back to the content path instead
 * of being told someone else's scheme was deleted.
 */
export type SchemeBinding = {
  id: string;
  userId: string;
  /** `canonicalScheme()` of the last copy this editor and that row agreed on. */
  syncedCanon: string;
  /**
   * The row's `version` when they agreed. Absent from a binding stored before
   * versions existed; `planReload` then falls back to comparing content, and
   * records one.
   */
  version?: number;
  /**
   * `canonicalScheme()` of a save that was sent and never heard back from. The
   * server may or may not hold it — a dropped response looks the same as a
   * dropped request — so if the row turns out to contain exactly this, the
   * change is ours and not somebody else's. See `planReload`.
   */
  sentCanon?: string;
};

export type LocalDoc = {
  /** Absent when nothing has been stored yet, or the payload was unreadable. */
  scheme?: Scheme;
  blend?: boolean;
  /** Which dots the colour wheel shows. */
  wheel?: WheelMode;
  binding: SchemeBinding | null;
};

const isBinding = (v: unknown): v is SchemeBinding => {
  if (!v || typeof v !== "object") return false;
  const b = v as Record<string, unknown>;
  return (
    typeof b.id === "string" &&
    typeof b.userId === "string" &&
    typeof b.syncedCanon === "string" &&
    (b.version === undefined || (typeof b.version === "number" && Number.isInteger(b.version))) &&
    (b.sentCanon === undefined || typeof b.sentCanon === "string")
  );
};

/**
 * Read the stored document. Returns `{ binding: null }` for a missing, corrupt
 * or legacy (`{ scheme, blend }`, pre-binding) payload — the legacy case is
 * deliberately indistinguishable from "unbound", which is exactly the
 * content-matching path it used to take.
 */
export function readLocalDoc(): LocalDoc {
  if (typeof window === "undefined") return { binding: null };
  try {
    const raw = localStorage.getItem(SCHEME_STORE_KEY);
    if (!raw) return { binding: null };
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return {
      scheme: (parsed?.scheme as Scheme | undefined) ?? undefined,
      blend: typeof parsed?.blend === "boolean" ? parsed.blend : undefined,
      wheel:
        parsed?.wheel === "elements" || parsed?.wheel === "paints" ? parsed.wheel : undefined,
      binding: isBinding(parsed?.binding) ? parsed.binding : null,
    };
  } catch {
    return { binding: null };
  }
}

/** Overwrite the stored document. Quota / private-mode failures are non-fatal. */
export function writeLocalDoc(doc: LocalDoc): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(
      SCHEME_STORE_KEY,
      JSON.stringify({
        scheme: doc.scheme,
        blend: doc.blend,
        wheel: doc.wheel,
        binding: doc.binding,
      }),
    );
  } catch {
    /* quota / private mode — non-fatal */
  }
}

/**
 * Forget a row that no longer exists — clearing the binding **and blanking the
 * document**, but only if the stored binding is for that row.
 *
 * Both halves matter. Clearing the binding alone would leave the deleted
 * scheme's content in storage, and the next load would take the unbound
 * content-matching path, match nothing, and re-insert it: the resurrection bug
 * again, one step further along.
 */
export function clearBoundScheme(id: string): void {
  const doc = readLocalDoc();
  if (doc.binding?.id !== id) return;
  writeLocalDoc({ ...doc, scheme: emptyScheme(), binding: null });
}

/**
 * Blank an unreadable document: drop the scheme **and** the binding, keeping
 * only the view preferences.
 *
 * The unconditional sibling of `clearBoundScheme`, for the case where the stored
 * scheme won't parse so there is no way to know which row it claimed to be. The
 * binding has to go with it for the same reason it does there — the restore
 * falls back to a blank seed, and a surviving binding would let the autosave
 * present that blank as row X's latest content and flush it over the real one.
 */
export function clearStoredScheme(): void {
  writeLocalDoc({ ...readLocalDoc(), scheme: emptyScheme(), binding: null });
}
