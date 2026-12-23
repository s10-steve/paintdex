"use client";

/**
 * "Your paints": which of the scheme's paints you own, which are on your
 * wishlist, which you'd need to buy — with "add to wishlist" and, for each one
 * you haven't got, the closest paint you own.
 *
 * The rules live in `lib/scheme/shopping-list.ts`; this is presentation.
 *
 * - **Signed out it renders nothing**, like every other collection control: the
 *   feature is accounts-only and the visualiser already has its own sign-in
 *   nudge.
 * - **It waits for both the collection and the catalogue.** With the catalogue
 *   still loading every paint would resolve to no id and land in "not in the
 *   catalogue", which is a wrong answer shown confidently.
 * - **Under the visualisation, collapsed by default**, so it costs one line and
 *   stays out of the editor, which is dense enough; the line carries the counts
 *   and the bulk add, so "have I got everything?" and acting on the answer need
 *   no opening. Not a `<details>`: a button can't go inside a `<summary>`.
 * - **"Add n to wishlist" never demotes an owned paint**: it acts on the
 *   `needed` group, which by construction holds only paints in neither list,
 *   and the provider skips anything already at that status.
 */
import Link from "next/link";
import { useId, useMemo, useState } from "react";
import { makerLabel } from "@/lib/paints/maker-label";
import type { BrowsePaint } from "@/lib/paints/types";
import type { Scheme } from "@/lib/scheme/types";
import {
  shoppingList,
  type ClosestOwned,
  type NeededItem,
  type ShoppingItem,
  type UnmatchedItem,
} from "@/lib/scheme/shopping-list";
import { useCollection } from "@/components/collection/collection-provider";
import { CollectionToggle } from "@/components/collection/collection-toggle";
import { MatchBadge } from "@/components/match-badge";
import { ChevronIcon } from "./icons";

export function ShoppingListCard({
  scheme,
  dbPaints,
  loadError,
}: {
  scheme: Scheme;
  dbPaints: BrowsePaint[] | null;
  loadError: boolean;
}) {
  const { enabled, phase, entries, setStatusMany } = useCollection();
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const panelId = useId();

  const hasPaints = scheme.elements.some((e) => e.paints.length > 0);
  const list = useMemo(
    () =>
      enabled && phase === "ready" && dbPaints && hasPaints
        ? shoppingList(scheme, dbPaints, entries)
        : null,
    [enabled, phase, dbPaints, hasPaints, scheme, entries],
  );

  if (!enabled || !hasPaints) return null;

  if (!list) {
    return (
      <div className="mt-4 rounded-xl border border-border bg-card px-4 py-3 text-xs text-muted-foreground shadow-sm">
        {loadError
          ? "Couldn’t load the paint database, so this scheme can’t be checked against your paints."
          : phase === "failed"
            ? "Couldn’t load your paints to check this scheme against them."
            : "Checking this scheme against your paints…"}
      </div>
    );
  }

  const { owned, wishlist, needed, unmatched } = list;

  const addAll = async () => {
    setBusy(true);
    try {
      await setStatusMany(
        needed.map((n) => n.paintId),
        "wishlist",
      );
    } finally {
      setBusy(false);
    }
  };

  const summary = [
    `${owned.length} owned`,
    wishlist.length ? `${wishlist.length} on wishlist` : null,
    needed.length ? `${needed.length} to buy` : null,
    unmatched.length ? `${unmatched.length} not in the catalogue` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <section
      aria-label="Your paints for this scheme"
      className="mt-4 rounded-xl border border-border bg-card shadow-sm"
    >
      <div className="flex items-center gap-3 px-4 py-3">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((v) => !v)}
          className="flex min-h-8 min-w-0 flex-1 items-center gap-2 rounded-md text-left text-[13.5px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className={`text-muted-foreground transition-transform ${open ? "" : "-rotate-90"}`}>
            <ChevronIcon />
          </span>
          <span className="flex min-w-0 flex-wrap items-baseline gap-x-2.5">
            <span className="font-semibold">Your paints</span>
            <span className="text-[13px] text-muted-foreground">{summary}</span>
          </span>
        </button>
        {needed.length > 0 && (
          <button
            type="button"
            onClick={() => void addAll()}
            disabled={busy}
            className="h-8 flex-none rounded-lg border border-border px-3 text-[13px] font-medium transition-colors hover:bg-muted disabled:opacity-50"
          >
            {busy ? "Adding…" : `Add ${needed.length} to wishlist`}
          </button>
        )}
      </div>

      <div id={panelId} hidden={!open} className="space-y-4 border-t border-border p-4">
        {needed.length > 0 ? (
          <Group title="To buy">
            {needed.map((item) => (
              <PaintRow key={item.paintId} item={item} closest={item.closestOwned} />
            ))}
          </Group>
        ) : null}

        {wishlist.length > 0 ? (
          <Group title="On your wishlist">
            {wishlist.map((item) => (
              <PaintRow key={item.paintId} item={item} closest={item.closestOwned} />
            ))}
          </Group>
        ) : null}

        {unmatched.length > 0 ? (
          <Group title="Not in the catalogue">
            {unmatched.map((item) => (
              <UnmatchedRow key={`${item.brand}|${item.name}|${item.hex}`} item={item} />
            ))}
          </Group>
        ) : null}

        {owned.length > 0 ? (
          <Group title="You own">
            {owned.map((item) => (
              <PaintRow key={item.paintId} item={item} />
            ))}
          </Group>
        ) : null}

        {needed.length === 0 && wishlist.length === 0 && unmatched.length === 0 ? (
          <p className="text-xs text-muted-foreground">You own every paint in this scheme.</p>
        ) : null}
      </div>
    </section>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section aria-label={title}>
      <h3 className="mb-1.5 text-xs font-semibold text-muted-foreground">{title}</h3>
      <ul className="space-y-1.5">{children}</ul>
    </section>
  );
}

const Swatch = ({ hex }: { hex: string }) => (
  <span
    aria-hidden
    className="h-6 w-6 flex-none rounded-md ring-1 ring-inset ring-black/15"
    style={{ background: hex }}
  />
);

function PaintRow({
  item,
  closest,
}: {
  item: ShoppingItem | NeededItem;
  closest?: ClosestOwned | null;
}) {
  const { paint } = item;
  return (
    <li className="rounded-md bg-muted/40 px-2 py-1.5">
      <div className="flex items-center gap-2">
        <Swatch hex={paint.hex} />
        <div className="min-w-0 flex-1">
          <Link
            href={`/paints/${paint.id}`}
            prefetch={false}
            className="block truncate text-[13px] font-medium hover:underline"
          >
            {paint.name}
          </Link>
          <span className="block truncate text-[11.5px] text-muted-foreground">
            {makerLabel(paint)} · {paint.range}
            {paint.discontinued ? " · Discontinued" : ""} — {item.elements.join(", ")}
          </span>
        </div>
        <CollectionToggle paintId={paint.id} paintName={paint.name} size="sm" />
      </div>
      {closest !== undefined ? <Closest closest={closest} forId={paint.id} /> : null}
    </li>
  );
}

function UnmatchedRow({ item }: { item: UnmatchedItem }) {
  return (
    <li className="rounded-md bg-muted/40 px-2 py-1.5">
      <div className="flex items-center gap-2">
        <Swatch hex={item.hex} />
        <div className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-medium">{item.name}</span>
          <span className="block truncate text-[11.5px] text-muted-foreground">
            {item.reason === "custom"
              ? "Custom colour — mix it yourself"
              : `${makerLabel(item)} — not found in the catalogue`}{" "}
            — {item.elements.join(", ")}
          </span>
        </div>
      </div>
      <Closest closest={item.closestOwned} />
    </li>
  );
}

/**
 * The closest owned paint of the same kind and finish (see `shopping-list.ts`).
 * Said as "closest colour you own" rather than "substitute": it's the nearest
 * like-for-like colour, not a promise that it paints the same.
 */
function Closest({ closest, forId }: { closest: ClosestOwned | null; forId?: string }) {
  // Ties back to "Your paints" on the paint page: the whole ranked list of what
  // you own, which is still worth a look when nothing like-for-like is close.
  const compare = forId ? (
    <Link
      href={`/paints/${forId}?mine=owned`}
      prefetch={false}
      className="text-primary hover:underline"
    >
      Compare with all yours →
    </Link>
  ) : null;
  if (!closest) {
    return (
      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 pl-8 text-[11.5px] text-muted-foreground">
        <span>Nothing close of the same kind in your paints.</span>
        {compare}
      </div>
    );
  }
  return (
    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 pl-8 text-[11.5px] text-muted-foreground">
      <span>Closest colour you own:</span>
      <span
        aria-hidden
        className="h-3.5 w-3.5 flex-none rounded ring-1 ring-inset ring-black/15"
        style={{ background: closest.paint.hex }}
      />
      <Link
        href={`/paints/${closest.paint.id}`}
        prefetch={false}
        className="font-medium text-foreground hover:underline"
      >
        {closest.paint.name}
      </Link>
      <MatchBadge distance={closest.distance} />
      {compare}
    </div>
  );
}
