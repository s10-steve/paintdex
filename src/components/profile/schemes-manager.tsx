"use client";

/**
 * The "My schemes" manager (the `/my-schemes` page) — a fuller home for saved
 * schemes than the Visualiser's inline picker. A row per scheme: the row opens
 * it, and everything else you can do to it is in the row's ⋯ menu. Rows rather
 * than a grid of cards, because people have a lot of schemes.
 *
 * All state is browser-side against Supabase (RLS scopes it to the signed-in
 * user); nothing here runs on the server. It's rendered inside `SignedInGate`,
 * so it can assume there's a signed-in user.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AlertBanner } from "@/components/alert-banner";
import { useAuth } from "@/components/auth/auth-provider";
import { PRIMARY_BUTTON } from "@/components/controls";
import { EmptyCard, PageTitle, SignedInGate } from "@/components/profile/signed-in-gate";
import {
  CloseIcon,
  CopyIcon,
  LinkIcon,
  MoreIcon,
  PencilIcon,
  PlusIcon,
  TrashIcon,
} from "@/components/scheme/icons";
import {
  BAR_ICON_BUTTON,
  MENU_DIVIDER,
  MENU_ITEM,
  MENU_PANEL,
} from "@/components/scheme/menu";
import { SchemeThumbnail } from "@/components/scheme/scheme-thumbnail";
import { useDisclosure } from "@/hooks/use-disclosure";
import {
  listSchemes,
  renameScheme,
  deleteScheme,
  duplicateScheme,
} from "@/lib/data/schemes";
import { importSchemeObject } from "@/lib/scheme/io";
import type { ResolvedPreset } from "@/lib/scheme/presets";
import { MAX_SCHEME_TITLE, type SchemeElement } from "@/lib/scheme/types";
import { uid } from "@/lib/scheme/uid";
import { useShareActions } from "@/hooks/use-share-actions";
import { clearBoundScheme } from "@/lib/scheme/local-store";
import type { SchemeRow } from "@/lib/supabase/types";

export function SchemesManager({
  examples = [],
}: {
  /** Offered to someone signed out, who has nothing of their own to list. */
  examples?: ResolvedPreset[];
}) {
  return (
    <SignedInGate
      title="My schemes"
      prompt="Sign in to save your schemes"
      signedOut={examples.length > 0 ? <Examples presets={examples} /> : null}
    >
      <SchemesList />
    </SignedInGate>
  );
}

function Examples({ presets }: { presets: ResolvedPreset[] }) {
  return (
    <section aria-labelledby="examples-heading" className="mt-7">
      <h2
        id="examples-heading"
        className="mb-2.5 text-[13px] font-medium text-muted-foreground"
      >
        Or open an example
      </h2>
      <ul className="grid gap-4 sm:grid-cols-3">
        {presets.map((p) => (
          <li key={p.slug}>
            <Link
              href={`/visualiser?preset=${p.slug}`}
              className="block overflow-hidden rounded-xl border border-border bg-card shadow-sm transition-colors hover:border-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <SchemeThumbnail elements={p.elements} className="h-[72px]" />
              <span className="block px-3 py-2.5 text-[13.5px] font-medium">{p.title}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function SchemesList() {
  const { user } = useAuth();
  const [schemes, setSchemes] = useState<SchemeRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const userId = user?.id;

  useEffect(() => {
    if (!userId) return;
    // Guarded like every other fetch in this feature. Without it a slow response
    // arriving after sign-out (or after a second load overtook it) still wrote
    // its rows into state — including, on an account switch, someone else's.
    let cancelled = false;
    /* eslint-disable react-hooks/set-state-in-effect */
    setLoading(true);
    setError(null);
    void (async () => {
      try {
        const rows = await listSchemes(userId);
        if (!cancelled) setSchemes(rows);
      } catch {
        if (!cancelled) setError("Couldn't load your schemes. Please try again.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    /* eslint-enable react-hooks/set-state-in-effect */
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const patch = (id: string, p: Partial<SchemeRow>) =>
    setSchemes((rows) => rows.map((r) => (r.id === id ? { ...r, ...p } : r)));

  // Guaranteed present inside SignedInGate; guard keeps TypeScript happy.
  if (!user) return null;

  return (
    <section aria-label="Saved schemes">
      <div className="mb-4 flex items-center justify-between gap-3">
        <PageTitle>My schemes</PageTitle>
        {/* `?new=1`, not a bare link: /visualiser opens whatever the editor was
            last holding, so without it "New scheme" reopens your last one. */}
        <Link href="/visualiser?new=1" className={PRIMARY_BUTTON}>
          <PlusIcon />
          New scheme
        </Link>
      </div>

      {/* Every failure on this page funnels through one `error` state (the cards
          lift theirs via `onError`), so one banner covers the lot. Pinned to the
          viewport rather than inline: a delete that fails from a card near the
          bottom of a long list used to report itself off-screen at the top. */}
      {error && <AlertBanner message={error} onDismiss={() => setError(null)} />}

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading your schemes…</p>
      ) : schemes.length === 0 ? (
        // Not after a failed load, where "No schemes yet" would be a guess.
        error ? null : (
          <EmptyCard title="No schemes yet">
            <Link href="/visualiser?new=1" className={PRIMARY_BUTTON}>
              Start one
            </Link>
          </EmptyCard>
        )
      ) : (
        <ul className="grid gap-2.5">
          {schemes.map((row) => (
            <SchemeListRow
              key={row.id}
              row={row}
              onPatch={patch}
              onRemoved={(id) => setSchemes((rows) => rows.filter((r) => r.id !== id))}
              onDuplicated={(newRow) => setSchemes((rows) => [newRow, ...rows])}
              onError={setError}
              userId={user.id}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function SchemeListRow({
  row,
  userId,
  onPatch,
  onRemoved,
  onDuplicated,
  onError,
}: {
  row: SchemeRow;
  userId: string;
  onPatch: (id: string, p: Partial<SchemeRow>) => void;
  onRemoved: (id: string) => void;
  onDuplicated: (row: SchemeRow) => void;
  onError: (msg: string | null) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(row.title);
  const [busy, setBusy] = useState(false);
  // Publishing, unpublishing and copying are shared with the visualiser's share
  // card — see `useShareActions`.
  const { shareBusy, copied, togglePublished, copyShareLink } = useShareActions({
    row,
    onPatch,
    onError,
  });
  const inputRef = useRef<HTMLInputElement>(null);
  // Whether this edit has already been settled — by Enter, Escape or blur.
  // Unmounting the input can fire its blur, so without this Escape went on to
  // *save* the draft it meant to discard, and Enter saved twice.
  const settledRef = useRef(false);

  const startRename = () => {
    settledRef.current = false;
    setDraft(row.title || "");
    setEditing(true);
    // Focus after the input renders.
    setTimeout(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    }, 0);
  };

  const cancelRename = () => {
    settledRef.current = true;
    setEditing(false);
  };

  const commitRename = async () => {
    if (settledRef.current) return;
    settledRef.current = true;
    setEditing(false);
    const title = draft.trim() || "Untitled scheme";
    if (title === row.title) return;
    onError(null);
    try {
      const { matched } = await renameScheme(row.id, title);
      if (!matched) {
        // Deleted on another device between this list loading and the rename.
        // Note this does NOT `clearBoundScheme` the way the delete below does,
        // and the asymmetry is deliberate: "no rows matched" also happens when a
        // session lapses (see `hasLiveSession`), and blanking a live document on
        // a maybe is the destructive direction. Dropping the card is reversible
        // — a reload brings it back if it was really there — and the visualiser
        // confirms properly before touching anything. Delete is different: the
        // user just asked for that one.
        onError("That scheme no longer exists — it was deleted on another device.");
        onRemoved(row.id);
        return;
      }
      onPatch(row.id, { title });
    } catch {
      onError("Couldn't rename that scheme.");
    }
  };

  const duplicate = async () => {
    if (busy) return;
    setBusy(true);
    onError(null);
    try {
      const copy = await duplicateScheme(
        userId,
        row.data,
        `${row.title || "Untitled scheme"} (copy)`,
      );
      onDuplicated(copy);
    } catch {
      onError("Couldn't duplicate that scheme (you may have hit the scheme limit).");
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (busy) return;
    if (!window.confirm(`Delete "${row.title || "Untitled scheme"}"? This can't be undone.`)) {
      return;
    }
    setBusy(true);
    onError(null);
    try {
      // A delete that matched nothing means it was already gone — for a delete
      // that's the desired end state, so it's still a success.
      await deleteScheme(row.id);
      // If the visualiser in this browser is holding this scheme, forget it:
      // otherwise its localStorage copy is unaccounted for on the next visit and
      // the sign-in path adopts it as a new row — the delete undone.
      clearBoundScheme(row.id);
      onRemoved(row.id);
    } catch {
      onError("Couldn't delete that scheme.");
      setBusy(false);
    }
  };

  const elements = useMemo(() => storedElements(row.data), [row.data]);
  const title = row.title || "Untitled scheme";
  const slug = row.is_public ? row.share_slug : null;

  const { open, dismiss, rootRef, buttonProps, panelProps } = useDisclosure();
  // Publishing swaps "Create public link" for "Copy link", taking the focused
  // button with it. Copying is what comes next, so focus goes there.
  const copyRef = useRef<HTMLButtonElement>(null);
  const asked = useRef(false);
  useEffect(() => {
    if (slug && asked.current) copyRef.current?.focus();
    asked.current = false;
  }, [slug]);

  return (
    <li className="flex items-center gap-3.5 rounded-xl border border-border bg-card p-2.5 pr-3 shadow-sm">
      {/* The name is the link; this is the same one with a bigger target. */}
      <Link href={href(row.id)} tabIndex={-1} aria-hidden className="flex-none">
        <SchemeThumbnail
          elements={elements}
          className="h-12 w-[120px] rounded-lg sm:w-[168px]"
        />
      </Link>

      <div className="min-w-0 flex-1">
        {editing ? (
          <input
            ref={inputRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={() => void commitRename()}
            onKeyDown={(e) => {
              if (e.key === "Enter") void commitRename();
              if (e.key === "Escape") cancelRename();
            }}
            aria-label="Scheme name"
            maxLength={MAX_SCHEME_TITLE}
            className="w-full rounded-md border border-input bg-background px-2 py-0.5 text-base font-semibold outline-none focus:border-primary sm:text-[15px]"
          />
        ) : (
          <Link
            href={href(row.id)}
            className="block truncate text-[15px] font-semibold tracking-tight hover:underline"
          >
            {title}
          </Link>
        )}
        <div className="flex items-center gap-2.5 text-xs text-muted-foreground">
          <span className="truncate">{formatDate(row.updated_at)}</span>
          {slug && (
            <Link
              href={`/scheme/${slug}`}
              target="_blank"
              title="Open the shared page"
              className="inline-flex min-h-6 flex-none items-center gap-1 text-green-700 hover:underline dark:text-green-400 [&_svg]:h-3 [&_svg]:w-3"
            >
              <LinkIcon />
              Shared
            </Link>
          )}
        </div>
      </div>

      <div ref={rootRef} className="relative flex-none">
        <button
          {...buttonProps}
          aria-label={`More actions for ${title}`}
          title={`More actions for ${title}`}
          className={`${BAR_ICON_BUTTON} text-muted-foreground hover:text-foreground`}
        >
          <MoreIcon />
        </button>
        {open && (
          <div {...panelProps} className={`${MENU_PANEL} right-0 w-[200px]`}>
            <button
              type="button"
              onClick={() => {
                dismiss();
                startRename();
              }}
              className={MENU_ITEM}
            >
              <PencilIcon />
              Rename
            </button>
            <button
              type="button"
              onClick={() => {
                dismiss();
                void duplicate();
              }}
              disabled={busy}
              className={MENU_ITEM}
            >
              <CopyIcon className="h-4 w-4" />
              Duplicate
            </button>
            {/* The link's own actions leave the menu open: copying says so on
                the button, and publishing is nearly always followed by it. */}
            {slug ? (
              <>
                <button
                  ref={copyRef}
                  type="button"
                  onClick={() => void copyShareLink()}
                  className={MENU_ITEM}
                >
                  <LinkIcon />
                  {copied ? "Copied!" : "Copy link"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    dismiss();
                    void togglePublished();
                  }}
                  disabled={busy || shareBusy}
                  className={MENU_ITEM}
                >
                  <CloseIcon />
                  Stop sharing
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  asked.current = true;
                  void togglePublished();
                }}
                disabled={busy || shareBusy}
                className={MENU_ITEM}
              >
                <LinkIcon />
                Create public link
              </button>
            )}
            <div className={MENU_DIVIDER} />
            <button
              type="button"
              onClick={() => {
                dismiss();
                void remove();
              }}
              disabled={busy}
              className={MENU_ITEM}
            >
              <TrashIcon />
              Delete
            </button>
          </div>
        )}
      </div>
    </li>
  );
}

/* -------------------------------------------------------------------- utils */

const href = (id: string) => `/visualiser?scheme=${id}`;

/** A row's elements, for its thumbnail. Unreadable data just has no picture. */
function storedElements(data: unknown): SchemeElement[] {
  try {
    return importSchemeObject(data, uid).elements;
  } catch {
    return [];
  }
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return "";
  }
}
