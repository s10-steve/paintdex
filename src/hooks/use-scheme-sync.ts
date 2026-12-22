"use client";

import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { createScheme, fetchScheme, listSchemes, updateScheme } from "@/lib/data/schemes";
import { toExportShape } from "@/lib/scheme/io";
import { SCHEME_STORE_KEY, type SchemeBinding } from "@/lib/scheme/local-store";
import { canonicalScheme, copyTitle, planReload, rowScheme, type ReloadPlan } from "@/lib/scheme/sync";
import { hasLiveSession } from "@/lib/supabase/session";
import { emptyScheme, type Scheme } from "@/lib/scheme/types";
import type { SchemeRow } from "@/lib/supabase/types";

// No "limit" member: the scheme cap goes through `notice`, which persists until
// dismissed, rather than a transient indicator state. See `adoptScheme`.
export type SyncState = "idle" | "saving" | "saved" | "error";

/** `?scheme=<uuid>` — open one of the signed-in user's saved rows. */
export const SCHEME_PARAM = "scheme";

/**
 * Whether a query string asks for a specific saved scheme.
 *
 * Mirrors `hasNewParam`. The precedence rule (`?scheme=` > `?new=1` >
 * `?preset=`) was enforced by three separate `"scheme"` string literals in three
 * files, which is a poor way to hold a rule that decides whether a user's work
 * survives a deep link.
 */
export const hasSchemeParam = (search: string): boolean =>
  new URLSearchParams(search).get(SCHEME_PARAM) !== null;

/** Shown when a scheme this browser was holding turns out to be gone. */
const DELETED_NOTICE =
  "That scheme was deleted on another device, so it hasn't been restored here.";

/** Shown when an insert is refused by the per-account scheme cap. */
const SCHEME_LIMIT_NOTICE =
  "You've reached the maximum number of saved schemes. Delete one from My schemes to make room.";

/** How long to leave between tab-focus refetches. */
const REFETCH_INTERVAL_MS = 10_000;

/**
 * How many refused saves in a row before giving up and saying so. A refusal is
 * followed by a fetch and a merge, which normally settles it on the next try;
 * only another writer landing between every fetch and every retry could keep it
 * going, and that is not something to spin on.
 */
const MAX_REFUSALS = 3;

/** Shown when edits to a scheme the user has left couldn't be saved. */
const unsavedDraftMessage = (title: string) =>
  `Your latest changes to "${title || "Untitled scheme"}" haven't been saved. Open it again from My schemes to finish saving them.`;

/** Shown when "Use the other" is picked but the other copy won't parse. */
const UNREADABLE_NOTICE =
  "The other version can't be read, so it can't be opened.";

/** A scheme the user switched away from before its edits were saved. */
type Draft = {
  scheme: Scheme;
  /** The binding those edits were made against. */
  base: SchemeBinding;
  /** Couldn't be saved in the background; waits for the user to reopen it. */
  stuck: boolean;
};

/** Asked before leaving a scheme whose edits are held back by a conflict. */
const leaveConflictMessage = (title: string) =>
  `Your latest changes to "${title}" haven't been saved, because it was also changed in another tab or on another device.\n\nLeave them behind? The other version stays saved.`;

/**
 * True when a Supabase error is the per-account scheme-count cap firing (the
 * `enforce_scheme_quota` trigger in supabase/schema.sql raises a message
 * starting "Scheme limit reached"). Lets the picker show a specific, actionable
 * message rather than the generic "Sync error".
 */
function isSchemeLimitError(err: unknown): boolean {
  const message =
    err && typeof err === "object" && "message" in err
      ? String((err as { message?: unknown }).message ?? "")
      : "";
  return message.toLowerCase().includes("scheme limit reached");
}

export type SchemeSync = {
  /** The signed-in user's schemes, most-recently-updated first. */
  savedSchemes: SchemeRow[];
  /** Which saved scheme the editor is currently bound to, if any. */
  activeSchemeId: string | null;
  /** That row, resolved. */
  activeRow: SchemeRow | null;
  syncState: SyncState;
  setSyncState: Dispatch<SetStateAction<SyncState>>;
  /**
   * A one-off message about something that happened to the user's data
   * elsewhere (currently: a scheme deleted on another device). Deliberately not
   * a `SyncState`: that one is overwritten by "Saving…" a second after the next
   * keystroke, and this needs to stay until it's read.
   */
  notice: string | null;
  dismissNotice: () => void;
  /**
   * Raise one from outside the hook. The share actions need it: their failures
   * ("deleted on another device", "your session may have expired") are things
   * the user has to act on, and the sync indicator is exactly the wrong place —
   * the next keystroke overwrites it with "Saving…".
   */
  showNotice: (message: string) => void;
  /** Switch the editor to one of the saved schemes. */
  selectScheme: (id: string) => void;
  /** Create a blank scheme on the account and switch to it. */
  newScheme: () => Promise<void>;
  /**
   * Save `next` to the account as a **new** row and switch the editor to it.
   * Nothing already saved is touched — this is how a scheme can be dropped into
   * a signed-in editor without the autosave writing it over the active row.
   */
  adoptScheme: (next: Scheme) => Promise<void>;
  /**
   * False while sign-in reconciliation is still in flight. Anything that wants to
   * *replace* the editor's scheme from outside must wait for this, or it races
   * the reconciliation and the debounced autosave. See `useSchemePreset`.
   */
  ready: boolean;
  /** Apply a partial update to one cached row (used by the share actions). */
  patchRow: (id: string, patch: Partial<SchemeRow>) => void;
  /**
   * Set when the active scheme was changed somewhere else **and** here, in the
   * same part, so the two can't be combined. Nothing is saved to that row until
   * `resolveConflict` is called; the editor keeps showing this tab's version.
   */
  conflict: { title: string } | null;
  /**
   * - `mine` — save this tab's version over the other one.
   * - `theirs` — open the other version, dropping this tab's edits.
   * - `both` — save this tab's version as a new scheme; the other stays as it is.
   */
  resolveConflict: (choice: "mine" | "theirs" | "both") => void;
};

/**
 * The account layer on top of `useLocalScheme`: loads the signed-in user's
 * schemes, reconciles them with whatever the editor already holds, and keeps the
 * active one autosaved.
 *
 * The reconciliation *decision* is pure and unit-tested — `planReload` (and the
 * `planSignInScheme` it defers to) in `src/lib/scheme/sync.ts`. Two guarantees
 * it exists to protect:
 *
 * 1. A scheme built while signed out that isn't already saved is adopted as a
 *    NEW row, never overwritten by a saved one.
 * 2. A scheme is **never re-created**. The local document carries a *binding* —
 *    which row it came from, and the copy and version we last agreed with it on
 *    (see `@/lib/scheme/local-store`) — so identity is a fact rather than
 *    something inferred by comparing content. Inferring it is what used to
 *    duplicate a scheme renamed on another device and undo a delete made on
 *    another device: any divergence looked like "unsaved work" and was inserted
 *    as a new row.
 *
 * 3. **A save never lands on a copy it didn't start from.** Every save names
 *    the row version it was edited from, and the server refuses it if the row
 *    has moved on (`updateScheme`). A refused save fetches the row and merges
 *    (`planReload`): parts changed on only one side are combined, and only when
 *    both sides changed the same part does the user choose (`conflict`). This
 *    is what makes the first two hold for writers this file never sees — a
 *    second tab, a second device, a tab left open across a deploy.
 *
 * And the one that makes the binding trustworthy: **it is this tab's own.**
 * It lives in memory, restored once at mount; other tabs' writes to
 * `localStorage` are only ever a hint to refetch (see the `storage` listener).
 *
 * `test/scheme-visualiser.test.tsx` pins all of these.
 *
 * Refs, and why each exists:
 * - `schemeRef` — a live handle, so the reconcile paths can read the current
 *   scheme without depending on `scheme` (which would re-run them on every edit).
 * - `skipSaveRef` — set just before a programmatic `setScheme`, so the debounced
 *   autosave doesn't immediately write back what was just fetched. Note the
 *   autosave's guards run *before* the flag is consumed, so anything that leaves
 *   the editor unbound must clear it too, or it swallows a later real save.
 * - `bindingRef` — this tab's binding, readable synchronously. See below.
 * - `deepLinkedRef` — honours `?scheme=<id>` exactly once.
 * - `reqRef` / `inflightRef` / `lastFetchRef` — ordering, mutual exclusion and
 *   throttling for the tab-focus refetch.
 * - `resaveRef` / `refusalsRef` — one save out at a time, and a bound on
 *   retrying refused ones. Two saves in flight from one tab would both name the
 *   same base version, and the second would be refused by the first: a conflict
 *   with yourself.
 * - `draftsRef` — edits to schemes the user has switched away from, by row id,
 *   until they are saved. Switching replaces the editor *and* the stored
 *   snapshot, so without this an edit still waiting for its turn existed nowhere.
 * - `saveSeqRef` — "the cache is ahead of any fetch that started before now".
 *   Bumped by the autosave *and* by `patchRow`; the invariant is that **any
 *   writer of a `schemes` column reports through `patchRow`**, or the refetch
 *   reverts it. See that function for what it cost when it didn't.
 */
export function useSchemeSync({
  scheme,
  setScheme,
  binding,
  setBinding,
  mounted,
}: {
  scheme: Scheme;
  setScheme: Dispatch<SetStateAction<Scheme>>;
  /** This tab's binding, restored by `useLocalScheme` and persisted with the scheme. */
  binding: SchemeBinding | null;
  setBinding: Dispatch<SetStateAction<SchemeBinding | null>>;
  mounted: boolean;
}): SchemeSync {
  const { user, loading: authLoading } = useAuth();
  const [savedSchemes, setSavedSchemes] = useState<SchemeRow[]>([]);
  const [activeSchemeId, setActiveSchemeId] = useState<string | null>(null);
  const [syncState, setSyncState] = useState<SyncState>("idle");
  const [notice, setNotice] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  /** The row a conflict is with, as last fetched. See `SchemeSync.conflict`. */
  const [conflictRow, setConflictRow] = useState<SchemeRow | null>(null);
  /**
   * Bumped to ask the autosave for a save it would otherwise not run, because
   * `scheme` hasn't changed: after a merge kept local edits, after a save that
   * had to wait for another to finish, and after "keep mine".
   */
  const [saveTick, setSaveTick] = useState(0);

  const deepLinkedRef = useRef(false);
  // The picker's rows as of the last render, for the autosave's deletion
  // branch: it runs in a timer, long after the effect captured its closure.
  const savedSchemesRef = useRef(savedSchemes);
  useEffect(() => {
    savedSchemesRef.current = savedSchemes;
  }, [savedSchemes]);
  const schemeRef = useRef(scheme);
  useEffect(() => {
    schemeRef.current = scheme;
  }, [scheme]);
  const skipSaveRef = useRef(false);
  const readyRef = useRef(false);
  const reqRef = useRef(0);
  /**
   * How many autosave writes are currently out. A count rather than a flag: the
   * effect's cleanup clears the pending *timer*, not a request already away, so
   * a second save can start while the first is still in flight — and with a
   * boolean the first one's `finally` would clear it while the second was still
   * running, reopening the refetch guard this exists to close.
   */
  const inflightRef = useRef(0);
  const lastFetchRef = useRef(0);
  /** Bumped by every completed save, so a refetch can tell its rows went stale. */
  const saveSeqRef = useRef(0);
  /** True while a row insert is out, so a double-click can't create two. */
  const creatingRef = useRef(false);
  /** The live active id, for async work that must not act on a stale one. */
  const activeIdRef = useRef<string | null>(null);
  useEffect(() => {
    activeIdRef.current = activeSchemeId;
  }, [activeSchemeId]);
  /**
   * This tab's binding, readable synchronously. Kept in step with the prop *and*
   * written directly by `setBindingNow`, because reconciliation reads it in the
   * same tick it was set. Never read from `localStorage` after mount: that key
   * is whichever tab wrote last — see `@/lib/scheme/local-store`.
   */
  const bindingRef = useRef(binding);
  useEffect(() => {
    bindingRef.current = binding;
  }, [binding]);
  const conflictRef = useRef(conflictRow);
  useEffect(() => {
    conflictRef.current = conflictRow;
  }, [conflictRow]);
  /** A save came due while another was still out; run it when that one lands. */
  const resaveRef = useRef(false);
  /** Consecutive refused saves, for `MAX_REFUSALS`. */
  const refusalsRef = useRef(0);
  const draftsRef = useRef(new Map<string, Draft>());

  /* ---- binding helpers ------------------------------------------------- */

  /** Set this tab's binding, for both the persisted state and synchronous readers. */
  const setBindingNow = (next: SchemeBinding | null) => {
    bindingRef.current = next;
    setBinding(next);
  };

  /**
   * Record which row the document belongs to, and the copy and version both
   * sides agree on. `synced` is the editor's scheme rather than the row's
   * `data`, because a rename from `/my-schemes` writes the `title` column only —
   * so a freshly-loaded row can legitimately hold a stale `data.title`.
   */
  const bind = (id: string, userId: string, synced: Scheme, version: number) => {
    setActiveSchemeId(id);
    setBindingNow({ id, userId, syncedCanon: canonicalScheme(synced), version });
  };

  /** Agree with `row` as it stands, without touching the editor. */
  const rebase = (row: SchemeRow, userId: string) => {
    bind(row.id, userId, rowScheme(row), row.version);
  };

  const clearConflict = () => {
    conflictRef.current = null;
    setConflictRow(null);
  };

  const unbind = () => {
    setActiveSchemeId(null);
    clearConflict();
    // The guard above the flag's consumption means an armed flag would otherwise
    // sit here and eat the next genuine save.
    skipSaveRef.current = false;
  };

  const loadRow = (row: SchemeRow, userId: string) => {
    const restored = rowScheme(row);
    skipSaveRef.current = true;
    setScheme(restored);
    bind(row.id, userId, restored, row.version);
    clearConflict();
    setSyncState("idle");
  };

  /**
   * Open a row the user asked for. If they left it with edits that haven't been
   * saved, those come back with the binding they were made against, and the
   * autosave carries on from there. The scheme being left is stashed on the way,
   * but only once this row is known to be readable: if it isn't, this throws and
   * nothing has moved.
   */
  const openRow = (row: SchemeRow, userId: string) => {
    const draft = draftsRef.current.get(row.id);
    if (!draft) {
      rowScheme(row);
      stashEdits();
      loadRow(row, userId);
      return;
    }
    draftsRef.current.delete(row.id);
    stashEdits();
    skipSaveRef.current = false;
    setScheme(draft.scheme);
    setActiveSchemeId(row.id);
    setBindingNow(draft.base);
    clearConflict();
    setSaveTick((t) => t + 1);
  };

  /**
   * Call just before the editor moves to another scheme: keep whatever this one
   * holds that the server hasn't confirmed, and save it in the background.
   * Edits held back by a conflict are excluded — `mayLeave` asked about those.
   */
  const stashEdits = () => {
    const base = bindingRef.current;
    if (!base || base.id !== activeIdRef.current || conflictRef.current) return;
    const local = schemeRef.current;
    if (base.sentCanon === undefined && canonicalScheme(local) === base.syncedCanon) return;
    draftsRef.current.set(base.id, { scheme: local, base, stuck: false });
    void pushDrafts();
  };

  /** Mark `saved` as sent but unconfirmed. Returns the binding to send it from. */
  const markSent = (base: SchemeBinding, saved: Scheme): SchemeBinding => ({
    ...base,
    sentCanon: canonicalScheme(saved),
  });

  /**
   * A save landed. Move the base forward, but only where the content descends
   * from what was sent: the editor or a draft still holding the very binding it
   * was sent from. Comparing id and version isn't enough — a row reopened from
   * the picker while the save was out carries the same ones.
   */
  const recordSaved = (sent: SchemeBinding, saved: Scheme, title: string, version: number) => {
    saveSeqRef.current++;
    const next: SchemeBinding = {
      id: sent.id,
      userId: sent.userId,
      syncedCanon: canonicalScheme(saved),
      version,
    };
    if (bindingRef.current === sent) setBindingNow(next);
    const draft = draftsRef.current.get(sent.id);
    if (draft?.base === sent) {
      if (canonicalScheme(draft.scheme) === next.syncedCanon) draftsRef.current.delete(sent.id);
      else draft.base = next;
    }
    // Reflect it in the cached row too — `data` and `version` as well as the
    // title — or reopening this scheme from the picker loads the copy from
    // before this save. Then keep the picker's most-recently-updated-first
    // order a reload would show.
    setSavedSchemes((rows) => {
      const at = new Date().toISOString();
      return rows
        .map((r) =>
          r.id === sent.id
            ? { ...r, title, data: toExportShape(saved), version, updated_at: at }
            : r,
        )
        .sort((a, b) => (a.updated_at < b.updated_at ? 1 : -1));
    });
  };

  /**
   * Save the drafts, one request at a time and never alongside the autosave's.
   * One that can't be settled without the user (a conflict, or no connection) is
   * kept, and they're told; reopening the scheme brings it back.
   */
  const pushDrafts = async () => {
    if (inflightRef.current > 0) return; // whoever is out calls this when it lands
    const entry = [...draftsRef.current].find(([, d]) => !d.stuck);
    if (!entry) return;
    const [id, draft] = entry;
    // Reopened or dropped while a request was out: no longer ours to settle.
    const current = () => draftsRef.current.get(id) === draft;
    const giveUp = () => {
      if (!current()) return;
      draft.stuck = true;
      setNotice(unsavedDraftMessage(draft.scheme.title));
    };
    inflightRef.current++;
    try {
      for (let refusals = 0; current(); ) {
        const { scheme: saved, base } = draft;
        const title = saved.title || "Untitled scheme";
        if (base.version !== undefined && base.sentCanon === undefined) {
          const sent = markSent(base, saved);
          draft.base = sent;
          const result = await updateScheme(id, toExportShape(saved), title, base.version);
          if (result.matched) {
            recordSaved(sent, saved, title, result.version);
            break;
          }
        }
        if (!(await hasLiveSession()) || ++refusals > MAX_REFUSALS) {
          giveUp();
          break;
        }
        const row = await fetchScheme(id);
        if (!current()) break;
        if (row === null) {
          draftsRef.current.delete(id);
          setSavedSchemes((rows) => rows.filter((r) => r.id !== id));
          break;
        }
        cacheRow(row);
        const plan = planReload({
          rows: [row],
          binding: draft.base,
          local: draft.scheme,
          userId: draft.base.userId,
        });
        if (plan.kind === "keep-local" || plan.kind === "merged") {
          if (plan.kind === "merged") draft.scheme = plan.scheme;
          draft.base = {
            id,
            userId: draft.base.userId,
            syncedCanon: canonicalScheme(rowScheme(row)),
            version: row.version,
          };
        } else if (plan.kind === "in-sync" || plan.kind === "load-row") {
          draftsRef.current.delete(id);
        } else {
          giveUp();
          break;
        }
      }
    } catch {
      giveUp();
    } finally {
      settleRequest();
    }
  };

  /** A request finished: let whatever was waiting for it go next. */
  const settleRequest = () => {
    inflightRef.current--;
    if (resaveRef.current) {
      resaveRef.current = false;
      setSaveTick((t) => t + 1);
    }
    void pushDrafts();
  };

  /** Replace one cached row with a fresher copy of it. */
  const cacheRow = (row: SchemeRow) => {
    setSavedSchemes((rows) => rows.map((r) => (r.id === row.id ? row : r)));
  };

  /**
   * The bound row is gone. Open the most recent survivor (or a blank scheme) and
   * say so — never re-create it, which is exactly what used to undo the delete.
   * Both the binding and the document go: leaving the deleted scheme's content
   * behind would let the unbound content path adopt it right back.
   */
  const openAfterDeletion = (rows: SchemeRow[], userId: string) => {
    setBindingNow(null);
    unbind();
    setNotice(DELETED_NOTICE);
    setSyncState("idle");
    if (rows[0]) loadRow(rows[0], userId);
    else setScheme(emptyScheme());
  };

  /**
   * Act on a plan for the bound row. The one place a merge outcome turns into
   * editor state, shared by reconciliation (initial load and refetch) and by a
   * refused save.
   */
  const applyBoundPlan = (
    plan: Extract<ReloadPlan, { row: SchemeRow }>,
    userId: string,
  ) => {
    const { row } = plan;
    switch (plan.kind) {
      case "in-sync":
        // Binding the editor to a row runs the autosave, which would write back
        // exactly what is already there — harmless to the content, but it bumps
        // `updated_at` and reorders the picker. Only when the id changes, though:
        // an armed flag with no effect run to consume it eats the next real save.
        if (activeIdRef.current !== row.id) skipSaveRef.current = true;
        rebase(row, userId);
        clearConflict();
        break;
      case "load-row":
        loadRow(row, userId);
        break;
      case "keep-local":
        // Unflushed local edits, and the server hasn't moved since we last
        // agreed: base them on the row as it stands and push them — to the same
        // row, so still no new one.
        rebase(row, userId);
        clearConflict();
        setSaveTick((t) => t + 1);
        break;
      case "merged":
        // The server's changes and ours touch different parts: show both, and
        // push the result (the `scheme` change runs the autosave).
        rebase(row, userId);
        clearConflict();
        setScheme(plan.scheme);
        break;
      case "conflict":
        // Bound to the row, but nothing may be written to it until the user
        // chooses. The base stays where it was, so "keep mine" and "keep both"
        // both still have the user's edits to work with.
        setActiveSchemeId(row.id);
        conflictRef.current = row;
        setConflictRow(row);
        setSyncState("idle");
        break;
    }
  };

  /* ---- reconcile a fresh row list against the editor ------------------- */

  const applyRows = (rows: SchemeRow[], userId: string, initial: boolean) => {
    const planFor = (binding: SchemeBinding | null) =>
      planReload({ rows, binding, local: schemeRef.current, userId });
    let plan = planFor(bindingRef.current);
    if (plan.kind === "stale") {
      // A list older than what this editor already knows (overtaken by our own
      // save) is a stale answer about every row in it, not just ours.
      if (!initial) return "done" as const;
      // On first load nothing of ours can have overtaken it, so a stored
      // version ahead of the server's means the server went backwards — a
      // project rebuilt from a backup, say. Not something to sit out: drop the
      // version and compare content, the way a pre-version binding does.
      plan = planFor({ ...bindingRef.current!, version: undefined });
      if (plan.kind === "stale") return "done" as const; // unreachable: no version, no staleness
    }
    setSavedSchemes(rows);
    switch (plan.kind) {
      case "deleted-elsewhere":
        openAfterDeletion(rows, userId);
        break;
      case "adopt-local":
      case "load-latest":
        // The unbound paths only make sense the first time: on a refetch the
        // document is already bound, and running "adopt-local" again would
        // insert a copy on every tab focus.
        if (!initial) break;
        if (plan.kind === "adopt-local") return "adopt" as const;
        // Safe: planSignInScheme only returns "load-latest" when `rows` is
        // non-empty (it returns "adopt-local" for an empty list).
        loadRow(rows[0], userId);
        break;
      default:
        applyBoundPlan(plan, userId);
    }
    return "done" as const;
  };

  // On sign-in: load the user's schemes (migrating the local one the first
  // time). On sign-out: drop server state; the localStorage path takes over
  // again, exactly as before accounts existed.
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    if (!mounted) return;
    if (!user) {
      draftsRef.current.clear();
      setSavedSchemes([]);
      unbind();
      setSyncState("idle");
      // Signed out there's nothing to reconcile against, so the editor's scheme is
      // settled — but ONLY once the initial session check has finished. While
      // `authLoading` is true, `user` is null because we don't know yet, not
      // because nobody is signed in (`user` derives from `session` in
      // AuthProvider, and `loading` starts true). Calling that "settled" lets an
      // outside writer take the signed-out path for a visitor who is actually
      // signed in — which for `useSchemePreset` means prompting and then
      // destroying unsaved work that `adoptScheme` exists to protect.
      // With Supabase unconfigured, `loading` is false from the start, so this
      // still resolves immediately.
      // The same distinction decides the binding: dropping it here whenever
      // `user` is null would drop it on every cold load, before the session
      // resolves, and take every signed-in visitor back to guessing identity
      // from content. Only a settled "nobody is signed in" clears it. (The
      // document itself stays, so signed-out editing still works; the trade-off
      // is that sign out → edit → sign back in adopts a new row rather than
      // clobbering the old one, which is the safe direction.)
      if (!authLoading && bindingRef.current) setBindingNow(null);
      setReady(!authLoading);
      readyRef.current = !authLoading;
      return;
    }
    // A new session's schemes are about to load; hold off outside writers until
    // we know whether the local scheme is being adopted or replaced.
    setReady(false);
    readyRef.current = false;
    const userId = user.id;
    const req = ++reqRef.current;
    let cancelled = false;
    (async () => {
      try {
        const rows = await listSchemes(userId);
        if (cancelled || req !== reqRef.current) return;
        lastFetchRef.current = Date.now();
        if (applyRows(rows, userId, true) === "adopt") {
          // Work built while signed out that isn't saved anywhere: adopt it as a
          // NEW scheme rather than overwriting it with a saved one.
          const local = schemeRef.current;
          const row = await createScheme(
            userId,
            toExportShape(local),
            local.title || "Untitled scheme",
          );
          if (cancelled) return;
          // The editor already shows `local`, so don't touch `scheme`; just
          // make the new row the active, top-of-list saved scheme.
          skipSaveRef.current = true;
          setSavedSchemes([row, ...rows]);
          bind(row.id, userId, local, row.version);
        }
        setSyncState("idle");
      } catch {
        if (!cancelled) setSyncState("error");
      } finally {
        // Settled either way — a failed load must not wedge the editor shut.
        if (!cancelled) {
          setReady(true);
          readyRef.current = true;
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    /* eslint-enable react-hooks/set-state-in-effect */
    // Deliberately keyed on the user's identity (plus the auth-loading flag, so
    // the signed-out branch re-settles once the session check resolves):
    // `setScheme` is stable, and depending on `scheme` would re-run this on every
    // edit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, mounted, authLoading]);

  // Pick up other tabs' and devices' changes: when the tab comes back to the
  // foreground (without this, a delete or rename made on a phone only lands on
  // the laptop after a manual reload), and when another tab in this browser
  // reports a newer version of the scheme this one is on.
  useEffect(() => {
    if (!mounted || !user) return;
    const userId = user.id;
    const refetch = (force: boolean) => {
      if (!readyRef.current || inflightRef.current > 0) return;
      // `visibilitychange` fires constantly on mobile, and each refetch is a
      // select over every row. A hint from another tab is specific enough to
      // skip the throttle.
      if (!force && Date.now() - lastFetchRef.current < REFETCH_INTERVAL_MS) return;
      lastFetchRef.current = Date.now();
      const req = ++reqRef.current;
      const seq = saveSeqRef.current;
      void (async () => {
        let rows: SchemeRow[];
        try {
          rows = await listSchemes(userId);
        } catch {
          /* a failed background refresh is not worth an error state */
          return;
        }
        // Fast tab switching can leave two of these in flight; only the newest
        // may touch the editor.
        if (req !== reqRef.current) return;
        // A save that started *after* this fetch did, and landed before it
        // came back, makes these rows older than what the server now holds.
        // (`planReload` would call our own row "stale" too, by version; this
        // also covers the columns that have no version, like `share_slug`.)
        if (seq !== saveSeqRef.current || inflightRef.current > 0) return;
        // Deliberately outside the catch above: `applyRows` reaches
        // `importSchemeObject`, which throws on a malformed row. Swallowing that
        // here made one bad row silently disable tab-focus refresh for good.
        applyRows(rows, userId, false);
      })();
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") refetch(false);
    };
    // Another tab wrote its snapshot. It is a *hint*, never state: all it can do
    // is make this tab ask the server, which is where the answer comes from. Two
    // windows side by side never fire `visibilitychange`, so without this they
    // only met at a refused save.
    const onStorage = (e: StorageEvent) => {
      if (e.key !== SCHEME_STORE_KEY || !e.newValue) return;
      const mine = bindingRef.current;
      if (!mine || mine.version === undefined) return;
      let theirs: { id?: unknown; version?: unknown } | undefined;
      try {
        theirs = (JSON.parse(e.newValue) as { binding?: typeof theirs })?.binding;
      } catch {
        return;
      }
      if (theirs?.id === mine.id && typeof theirs.version === "number" && theirs.version > mine.version) {
        refetch(true);
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("storage", onStorage);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("storage", onStorage);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, mounted]);

  // Debounced autosave to the account for the active scheme. Blend is a view
  // preference and isn't part of the stored scheme, so it's excluded here.
  useEffect(() => {
    if (!mounted || !user || !activeSchemeId) return;
    // Never write before reconciliation has decided what this document is: an
    // early save would push a stale copy over a rename made elsewhere.
    if (!ready) return;
    // Nor while a conflict is waiting on the user. The edits are kept — in the
    // editor and in this tab's `localStorage` snapshot, where a reload finds
    // the same conflict again — but they don't reach the row until resolved.
    if (conflictRow) return;
    if (skipSaveRef.current) {
      skipSaveRef.current = false;
      return;
    }
    const userId = user.id;
    const id = activeSchemeId;
    setSyncState("saving");
    const title = scheme.title || "Untitled scheme";
    const saved = scheme;
    const timer = setTimeout(async () => {
      // One save at a time. A second would name the same base version as the
      // first and be refused by it.
      if (inflightRef.current > 0) {
        resaveRef.current = true;
        return;
      }
      const base = bindingRef.current;
      if (!base || base.id !== id) return;
      inflightRef.current++;
      try {
        // Two cases go straight to fetch-and-merge, as if refused. An earlier
        // save that was never answered: find out whether it landed before
        // sending another, or there'd be two to recognise. And a binding stored
        // before versions existed, which reconciliation settles before `ready`,
        // so that one only covers the impossible.
        let result: Awaited<ReturnType<typeof updateScheme>> = { matched: false };
        if (base.version !== undefined && base.sentCanon === undefined) {
          const sent = markSent(base, saved);
          // Persisted with the snapshot, so a reload mid-request knows it too.
          setBindingNow(sent);
          result = await updateScheme(id, toExportShape(saved), title, base.version);
          if (result.matched) recordSaved(sent, saved, title, result.version);
        }
        if (result.matched) {
          refusalsRef.current = 0;
          setSyncState("saved");
          return;
        }

        // Refused. The row moved on, or it's gone, or this session quietly lost
        // its identity — an anon-key request has `auth.uid() = null`, so RLS
        // matches none of our rows and a live scheme looks exactly like a
        // deleted one. Reading the row back can't separate those (same
        // policies), so ask about the session first.
        if (!(await hasLiveSession())) {
          setSyncState("error");
          return;
        }
        let row: SchemeRow | null;
        try {
          row = await fetchScheme(id);
        } catch {
          setSyncState("error");
          return;
        }
        // Anything that would change what the user is looking at is gated on
        // them still looking at this row: by now they may have switched, and
        // acting on a stale in-flight write is its own bug.
        if (activeIdRef.current !== id) {
          // Nothing to say about a row the editor has left — just don't leave
          // the indicator stuck on "Saving…".
          setSyncState("idle");
          return;
        }
        if (row === null) {
          // If the re-list fails too, fall back to what the picker already
          // holds minus the deleted row. Falling back to `[]` opened a blank
          // scheme and emptied the picker, as if every other saved scheme had
          // gone with it.
          const rows = await listSchemes(userId).catch(() =>
            savedSchemesRef.current.filter((r) => r.id !== id),
          );
          setSavedSchemes(rows);
          openAfterDeletion(rows, userId);
          return;
        }
        if (++refusalsRef.current > MAX_REFUSALS) {
          refusalsRef.current = 0;
          setSyncState("error");
          return;
        }
        cacheRow(row);
        const plan = planReload({
          rows: [row],
          binding: bindingRef.current,
          local: schemeRef.current,
          userId,
        });
        if ("row" in plan) applyBoundPlan(plan, userId);
        else setSyncState("idle");
        // An unanswered save that did land, with nothing typed since.
        if (plan.kind === "in-sync") setSyncState("saved");
      } catch {
        setSyncState("error");
      } finally {
        settleRequest();
      }
    }, 1000);
    // Clearing the timer only helps while it's still pending; once the write is
    // away, the checks against `bindingRef` and `activeIdRef` above are what
    // stop its completion acting on an editor that has moved on.
    return () => clearTimeout(timer);
    // Keyed on `user?.id`, not `user`, like every other effect here.
    // `AuthProvider` calls `setSession` on every `onAuthStateChange` event, so a
    // token refresh (roughly hourly) hands us a fresh `user` object with the
    // same id. Depending on the object re-ran this on each one: a redundant
    // write, a spurious "Saving…", and — worse — a chance to consume
    // `skipSaveRef` on a run it was never armed for.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scheme, user?.id, activeSchemeId, mounted, ready, conflictRow, saveTick]);

  /* ---- saved-scheme picker handlers ---- */

  /**
   * Whether it's all right to move the editor off its current scheme. Only a
   * conflict makes it a question: then the editor holds edits that exist
   * nowhere else, and switching would drop them. (Edits merely waiting to be
   * saved go with `stashEdits` instead.) The conflict itself is cleared by
   * whatever opens next, so a switch that then fails leaves it standing.
   */
  const mayLeave = (): boolean => {
    const row = conflictRef.current;
    if (!row) return true;
    return window.confirm(leaveConflictMessage(row.title || "Untitled scheme"));
  };

  const selectScheme = (id: string) => {
    if (id === activeSchemeId || !user) return;
    const row = savedSchemes.find((r) => r.id === id);
    if (!row) return;
    if (!mayLeave()) return;
    try {
      openRow(row, user.id);
    } catch {
      setSyncState("error");
    }
  };

  /**
   * Insert `next` as a new row and bind the editor to it. False if it failed.
   *
   * `from` is the editor's own scheme when `next` is a retitled copy of it
   * ("Keep both"): the user may type while the insert is out, so the editor then
   * keeps what it holds and the autosave sends the difference.
   */
  const createAndBind = async (next: Scheme, from?: Scheme): Promise<boolean> => {
    if (!user) return false;
    // Double-clicking "New" created two rows. `useShareActions` guards with
    // `shareBusy` and `SchemeCard` with `busy`; this was the one that didn't.
    if (creatingRef.current) return false;
    creatingRef.current = true;
    try {
      const row = await createScheme(
        user.id,
        toExportShape(next),
        next.title || "Untitled scheme",
      );
      if (!from) stashEdits();
      skipSaveRef.current = !from;
      setSavedSchemes((rows) => [row, ...rows]);
      setScheme(
        from
          ? (live) => ({ ...live, title: live.title === from.title ? next.title : live.title })
          : next,
      );
      bind(row.id, user.id, next, row.version);
      clearConflict();
      setSyncState("idle");
      return true;
    } catch (e) {
      if (isSchemeLimitError(e)) {
        // Through `notice`, not `syncState`. The state lives in a small
        // aria-live span that the very next scheme change overwrites with
        // "Saving…" — so a capped user clicking "Open in the designer" on the
        // homepage carousel saw the only explanation flash past, with the
        // `?preset=` param already stripped and no example loaded. `notice` is
        // the field that exists for exactly this: it stays until it's read.
        setNotice(SCHEME_LIMIT_NOTICE);
        setSyncState("idle");
      } else {
        setSyncState("error");
      }
      return false;
    } finally {
      creatingRef.current = false;
    }
  };

  /**
   * Save `next` as a new row and switch the editor to it. Used both for the
   * "New" button (a blank scheme) and for dropping an example scheme into a
   * signed-in editor — going through a *new* row is what keeps the debounced
   * autosave from writing it over whatever was already active.
   */
  const adoptScheme = async (next: Scheme) => {
    if (!user || !mayLeave()) return;
    await createAndBind(next);
  };

  const newScheme = () => adoptScheme(emptyScheme());

  const resolveConflict = (choice: "mine" | "theirs" | "both") => {
    const row = conflictRef.current;
    if (!row || !user) return;
    // Shown alongside the question; answering again starts afresh.
    setNotice(null);
    switch (choice) {
      case "mine":
        // Base this tab's version on the other one, so the save is accepted —
        // unless the row moves again first, in which case it is refused and
        // merged like any other.
        try {
          rebase(row, user.id);
        } catch {
          // The other copy won't parse. Replacing it only needs its version.
          const base = bindingRef.current;
          if (!base) return;
          setBindingNow({ ...base, version: row.version, sentCanon: undefined });
        }
        clearConflict();
        setSaveTick((t) => t + 1);
        break;
      case "theirs":
        try {
          loadRow(row, user.id);
        } catch {
          setNotice(UNREADABLE_NOTICE);
        }
        break;
      case "both": {
        // The other version is already saved where it is; this tab's becomes a
        // new scheme. Nothing is written to the contested row.
        const local = schemeRef.current;
        void createAndBind({ ...local, title: copyTitle(local.title) }, local);
        break;
      }
    }
  };

  // Honour a `?scheme=<id>` deep link once the user's schemes are loaded, so the
  // account page's "Edit" and the viewer's "Save a copy" open the right scheme.
  // Read from window.location (client-only) to avoid a Suspense boundary.
  //
  // Gated on `ready` — which is what "reconciliation has finished" actually
  // means. The old proxy for it, `savedSchemes.length > 0`, never terminated for
  // a user with no rows (so `?scheme=` stayed in the URL), and the tab-focus
  // refetch replaces `savedSchemes` often enough to make that matter.
  useEffect(() => {
    if (!user || !ready || deepLinkedRef.current) return;
    deepLinkedRef.current = true;
    const wanted = new URLSearchParams(window.location.search).get(SCHEME_PARAM);
    if (!wanted) return;
    const row = savedSchemes.find((r) => r.id === wanted);
    if (row && row.id !== activeSchemeId && mayLeave()) openRow(row, user.id);
    // Drop the param so a later reload doesn't force-reselect over the user's
    // subsequent picks.
    const url = new URL(window.location.href);
    url.searchParams.delete(SCHEME_PARAM);
    window.history.replaceState(null, "", url.pathname + url.search);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, ready, savedSchemes]);

  /**
   * Reflect a server write into the cached row list.
   *
   * **Every writer of a `schemes` column must report through here**, and here
   * must move `saveSeqRef`, or the tab-focus refetch will quietly undo it. That
   * refetch guards itself by capturing `saveSeqRef` before it fetches and
   * bailing if it moved — but only the autosave was bumping it, so the writers
   * that go through this function (`renameScheme`, `publishScheme` /
   * `unpublishScheme`, `setSchemePhotoPath`) were invisible to it. A refetch
   * already in flight when one of those landed returned pre-write rows and
   * reverted the column.
   *
   * For `photo_path` that is cosmetic until the next refetch. For publishing it
   * is not: a reverted `share_slug` re-enables the publish control, and
   * `useShareActions` reads `row.share_slug ?? makeShareSlug(…)` — so the next
   * click mints a *new* slug and overwrites the old one, killing a link the user
   * has already copied and sent. The `??` exists precisely so republishing keeps
   * the link, which a stale cache defeats.
   *
   * The cost of the bump is that an in-flight refetch is discarded and retried
   * on the next focus. That is the right trade: "our cache is ahead of any fetch
   * that started before now" is exactly what `saveSeqRef` already means.
   */
  const patchRow = (id: string, patch: Partial<SchemeRow>) => {
    saveSeqRef.current++;
    setSavedSchemes((rows) => rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  return {
    savedSchemes,
    activeSchemeId,
    activeRow: savedSchemes.find((r) => r.id === activeSchemeId) ?? null,
    syncState,
    setSyncState,
    notice,
    dismissNotice: () => setNotice(null),
    showNotice: setNotice,
    selectScheme,
    newScheme,
    adoptScheme,
    ready,
    patchRow,
    conflict: conflictRow ? { title: conflictRow.title || "Untitled scheme" } : null,
    resolveConflict,
  };
}
