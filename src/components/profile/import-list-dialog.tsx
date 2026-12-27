"use client";

/**
 * Import a list of paints from a CSV or pasted text: put it in, check what it
 * was taken to mean, then save.
 *
 * The check is the point. The matching (`paints/collection-csv.ts`) is strict
 * about being sure, so what lands here is a pile it's sure of and two it isn't,
 * and the two are what's on screen: which of several paints a row meant, and
 * the rows nothing fits, while the list is still in front of you to fix.
 *
 * It only ever adds paints or moves one from the wishlist to owned. Replacing a
 * collection is for the JSON backup, which can't misread anything.
 */
import { useEffect, useId, useRef, useState } from "react";
import { BAR_BUTTON, BAR_SELECT, PRIMARY_BUTTON } from "@/components/controls";
import { Segmented } from "@/components/scheme/segmented";
import { useModalDialog } from "@/hooks/use-modal-dialog";
import { downloadCSV } from "@/lib/download";
import {
  LIST_TEMPLATE,
  TEMPLATE_FILENAME,
  matchPaintList,
  planImport,
  readPaintList,
  type RowMatch,
} from "@/lib/paints/collection-csv";
import { MAX_IMPORT_ENTRIES, type CollectionEntry } from "@/lib/paints/collection-io";
import { LIST_ACCEPT, readListFile } from "@/lib/paints/list-file";
import { makerLabel } from "@/lib/paints/maker-label";
import type { BrowsePaint } from "@/lib/paints/types";
import type { PaintStatus } from "@/lib/supabase/types";

interface Review {
  matches: RowMatch[];
  notOwned: number;
}

const PLACEHOLDER = "Nuln Oil, Citadel\nVallejo 70.950 Black\nMatt Black, Army Painter, Warpaints Fanatic";

const plural = (n: number, word: string) => `${n.toLocaleString()} ${word}${n === 1 ? "" : "s"}`;

/** Everything that tells two paints of one name apart. */
const describe = (p: BrowsePaint) =>
  [p.name, makerLabel(p), p.range, p.discontinued && "discontinued"].filter(Boolean).join(" · ");

function review(text: string, paints: readonly BrowsePaint[]): Review | string {
  try {
    const { rows, notOwned } = readPaintList(text, paints);
    if (rows.length > 0) return { matches: matchPaintList(rows, paints), notOwned };
    return notOwned > 0
      ? "That list doesn't have any paints marked as owned or wanted."
      : "There are no paints in that list.";
  } catch (e) {
    return e instanceof Error ? e.message : "Couldn't read that list.";
  }
}

const guesses = (r: Review) =>
  r.matches.map((m) => (m.kind === "matched" ? m.paint : m.kind === "check" ? m.guess : null));

export function ImportListDialog({
  initialText,
  paints,
  current,
  onImport,
  onClose,
}: {
  /** A file's contents, to go straight to the check; empty to start by pasting. */
  initialText: string;
  paints: readonly BrowsePaint[];
  current: ReadonlyMap<string, PaintStatus>;
  /** Rejects if it couldn't save, which leaves the dialog and its choices up. */
  onImport: (entries: CollectionEntry[]) => Promise<void>;
  onClose: () => void;
}) {
  const [text, setText] = useState(initialText);
  const [start] = useState(() => (initialText ? review(initialText, paints) : null));
  const [checked, setChecked] = useState<Review | null>(typeof start === "object" ? start : null);
  const [error, setError] = useState(typeof start === "string" ? start : "");
  /** The paint chosen for each row, by position. */
  const [picks, setPicks] = useState<(BrowsePaint | null)[]>(() => (checked ? guesses(checked) : []));
  const [list, setList] = useState<PaintStatus>("owned");
  const [saving, setSaving] = useState(false);

  const titleId = useId();
  const helpId = useId();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  // Mid-save, Escape would close the one place a failure can be shown.
  const dialogRef = useModalDialog({ onClose, onEscape: () => saving });

  // Each step's buttons go when it does, and would take the focus with them.
  const step = checked ? "check" : "enter";
  const shown = useRef(step);
  useEffect(() => {
    if (shown.current === step) return;
    shown.current = step;
    titleRef.current?.focus();
  }, [step]);

  const read = (value: string) => {
    const result = review(value, paints);
    if (typeof result === "string") return setError(result);
    setError("");
    setChecked(result);
    setPicks(guesses(result));
  };

  const readFile = async (file: File) => {
    try {
      const value = await readListFile(file);
      setText(value);
      read(value);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't read that file.");
    }
  };

  const plan = planImport(
    picks.map((paint, i) => ({ paint, status: checked?.matches[i].row.status ?? null })),
    list,
    current,
  );
  const added = plan.entries.filter((e) => !current.has(e.paintId)).length;
  const tooMany = current.size + added > MAX_IMPORT_ENTRIES;

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      await onImport(plan.entries);
    } catch {
      setError("Couldn't save your paints. Please try again.");
      setSaving(false);
    }
  };

  const problem = tooMany
    ? `That would take you past ${MAX_IMPORT_ENTRIES.toLocaleString()} paints, the most a collection can hold.`
    : error;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6">
      {/* Not a way out: a stray click would throw away every choice made. */}
      <div className="absolute inset-0 bg-black/50" aria-hidden="true" />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative flex max-h-full w-full max-w-2xl flex-col rounded-xl border border-border bg-background shadow-xl"
      >
        <header className="flex flex-none items-center justify-between gap-3 border-b border-border px-4 py-3">
          <h2 ref={titleRef} id={titleId} tabIndex={-1} className="font-semibold outline-none">
            {checked ? "Check your list" : "Import a list"}
          </h2>
          <button type="button" onClick={onClose} disabled={saving} className={BAR_BUTTON}>
            Cancel
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          {checked ? (
            <Check
              review={checked}
              picks={picks}
              onPick={(i, paint) => setPicks((p) => p.map((old, j) => (j === i ? paint : old)))}
              list={list}
              onList={setList}
              already={plan.already}
            />
          ) : (
            <>
              <textarea
                aria-label="Your list"
                aria-describedby={helpId}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={PLACEHOLDER}
                rows={9}
                className="w-full resize-y rounded-lg border border-border bg-card p-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
              />
              <p id={helpId} className="mt-2 text-[13px] text-muted-foreground">
                One paint per line, with its brand. Add the code or range if you have it.
              </p>
              <p className="mt-2 text-[13px] text-muted-foreground">
                Using a spreadsheet?{" "}
                <button
                  type="button"
                  onClick={() => downloadCSV(LIST_TEMPLATE, TEMPLATE_FILENAME)}
                  className="rounded font-medium text-primary underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Download the CSV template
                </button>
                , fill it in, then choose it below.
              </p>
            </>
          )}
        </div>

        <footer className="flex flex-none flex-wrap items-center justify-end gap-2 border-t border-border px-4 py-3">
          {problem ? (
            <p role="alert" className="min-w-0 flex-[1_0_100%] text-sm text-red-700 dark:text-red-300">
              {problem}
            </p>
          ) : null}
          {checked ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setError("");
                  setChecked(null);
                }}
                disabled={saving}
                className={`${BAR_BUTTON} mr-auto`}
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => void save()}
                disabled={saving || tooMany || plan.entries.length === 0}
                className={PRIMARY_BUTTON}
              >
                {saving ? "Importing…" : `Import ${plural(plan.entries.length, "paint")}`}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className={`${BAR_BUTTON} mr-auto`}
              >
                Choose a CSV
              </button>
              <input
                ref={fileRef}
                type="file"
                accept={LIST_ACCEPT}
                aria-label="CSV file"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void readFile(file);
                  e.target.value = "";
                }}
              />
              <button
                type="button"
                onClick={() => read(text)}
                disabled={!text.trim()}
                className={PRIMARY_BUTTON}
              >
                Next
              </button>
            </>
          )}
        </footer>
      </div>
    </div>
  );
}

function Check({
  review: { matches, notOwned },
  picks,
  onPick,
  list,
  onList,
  already,
}: {
  review: Review;
  picks: (BrowsePaint | null)[];
  onPick: (index: number, paint: BrowsePaint | null) => void;
  list: PaintStatus;
  onList: (list: PaintStatus) => void;
  already: number;
}) {
  const [showMatched, setShowMatched] = useState(false);
  const matchedId = useId();
  const rows = matches.map((match, index) => ({ match, index }));
  const matched = rows.filter((r) => r.match.kind === "matched");
  const toCheck = rows.filter((r) => r.match.kind === "check");
  const missing = rows.filter((r) => r.match.kind === "missing");
  const undecided = toCheck.filter((r) => !picks[r.index]).length;

  const notes = [
    already > 0 && `${plural(already, "paint")} already in your collection`,
    notOwned > 0 && `${plural(notOwned, "row")} skipped, marked as not owned`,
  ].filter(Boolean);

  return (
    <div className="space-y-6 text-sm">
      {matches.some((m) => m.row.status === null) ? (
        <div className="flex flex-wrap items-center gap-3">
          <span>Add to</span>
          <Segmented<PaintStatus>
            label="Add to"
            value={list}
            onChange={onList}
            options={[
              { value: "owned", label: "Owned" },
              { value: "wishlist", label: "Wishlist" },
            ]}
          />
        </div>
      ) : null}

      {notes.length > 0 ? <p className="text-muted-foreground">{notes.join(" · ")}</p> : null}

      {toCheck.length > 0 ? (
        <section aria-label="Which paint?">
          <h3 className="font-semibold">
            Which paint? <Count n={toCheck.length} />
          </h3>
          {undecided > 0 ? (
            <p className="mt-0.5 text-[13px] text-muted-foreground">
              {plural(undecided, "row")} will be left out until you choose.
            </p>
          ) : null}
          <ul className="mt-2 divide-y divide-border">
            {toCheck.map(({ match, index }) =>
              match.kind === "check" ? (
                <li key={index} className="grid gap-1.5 py-2.5 sm:grid-cols-2 sm:items-center sm:gap-3">
                  <RowText row={match.row} />
                  <span className="flex min-w-0 items-center gap-2">
                    <Swatch hex={picks[index]?.hex} />
                    <select
                      aria-label={`Paint for ${match.row.text}`}
                      value={picks[index]?.id ?? ""}
                      onChange={(e) =>
                        onPick(index, match.options.find((p) => p.id === e.target.value) ?? null)
                      }
                      className={`${BAR_SELECT} min-w-0 flex-1`}
                    >
                      <option value="">Leave out</option>
                      {match.options.map((p) => (
                        <option key={p.id} value={p.id}>
                          {describe(p)}
                        </option>
                      ))}
                    </select>
                  </span>
                </li>
              ) : null,
            )}
          </ul>
        </section>
      ) : null}

      {missing.length > 0 ? (
        <section aria-label="Not found">
          <h3 className="font-semibold">
            Not found <Count n={missing.length} />
          </h3>
          <ul className="mt-2 divide-y divide-border">
            {missing.map(({ match, index }) => (
              <li key={index} className="grid gap-0.5 py-2 sm:grid-cols-2 sm:gap-3">
                <RowText row={match.row} />
                <span className="text-muted-foreground">
                  {match.kind === "missing" && match.reason === "brand"
                    ? "We don\u2019t have this brand"
                    : "No paint by this name or code"}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {matched.length > 0 ? (
        <section aria-label="Matched">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-semibold">
              Matched <Count n={matched.length} />
            </h3>
            <button
              type="button"
              aria-expanded={showMatched}
              aria-controls={matchedId}
              onClick={() => setShowMatched((s) => !s)}
              className={BAR_BUTTON}
            >
              {showMatched ? "Hide" : "Show"}
            </button>
          </div>
          <ul id={matchedId} className="mt-2 divide-y divide-border">
            {showMatched
              ? matched.map(({ match, index }) =>
                  match.kind === "matched" ? (
                    <li key={index} className="grid gap-1 py-2 sm:grid-cols-2 sm:gap-3">
                      <RowText row={match.row} />
                      <span className="flex min-w-0 items-center gap-2">
                        <Swatch hex={match.paint.hex} />
                        <span className="min-w-0">{describe(match.paint)}</span>
                      </span>
                    </li>
                  ) : null,
                )
              : null}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

const Count = ({ n }: { n: number }) => (
  <span className="font-normal text-muted-foreground">{n.toLocaleString()}</span>
);

const RowText = ({ row }: { row: RowMatch["row"] }) => (
  <span className="min-w-0 [overflow-wrap:anywhere]">
    <span className="text-muted-foreground">Line {row.line}: </span>
    {row.text}
  </span>
);

const Swatch = ({ hex }: { hex?: string }) => (
  <span
    aria-hidden="true"
    className={`h-6 w-6 flex-none rounded-md ${hex ? "ring-1 ring-inset ring-foreground/15" : "border border-dashed border-border"}`}
    style={hex ? { backgroundColor: hex } : undefined}
  />
);
