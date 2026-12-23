"use client";

import { useRef, useState, type CSSProperties, type FocusEvent } from "react";
import type { DragHandleProps } from "@/hooks/use-drag-reorder";
import type { BrowsePaint } from "@/lib/paints/types";
import { cataloguePaintId, paintCode } from "@/lib/paints/catalogue-match";
import { makerLabel } from "@/lib/paints/maker-label";
import { components, displayHex, hasMix, mixName, ratioLabel } from "@/lib/scheme/mix";
import {
  MAX_MIX_COMPONENTS,
  MAX_NOTE,
  ROLES,
  ROLE_KEYS,
  isCustomColour,
  paintMeta,
  roleOf,
  type MixComponent,
  type SchemePaint,
  type SchemeRole,
} from "@/lib/scheme/types";
import type { HoverHandlers } from "../scheme-bars";
import { AddPaint } from "./add-paint";
import { IconBtn } from "./icon-btn";
import { ChevronIcon, GripIcon } from "./icons";
import { CollectionToggle } from "../collection/collection-toggle";

/**
 * Whether a focusout means the user has genuinely left a panel, so it should
 * collapse. `stay` is the panel itself plus the button that opens it.
 *
 * Two cases have to be told apart, and `relatedTarget` is null in both: focus
 * moved to something unfocusable (a click on the page background — collapse),
 * or the window itself lost focus (an OS colour picker, an alt-tab — don't, or
 * the panel disappears behind the user's back). `document.activeElement` is
 * what separates them: it stays inside the panel in the second case.
 *
 * Including the opening button matters because blur runs *before* its click, so
 * collapsing here would let the toggle immediately reopen what the user meant
 * to shut, and the button would look dead.
 */
function focusLeft(e: FocusEvent, ...stay: Array<Node | null>): boolean {
  const inside = (n: Node | null) => stay.some((s) => Boolean(s && n && (s === n || s.contains(n))));
  const next = e.relatedTarget as Node | null;
  return next ? !inside(next) : !inside(document.activeElement);
}

/**
 * The collection toggle for one paint in a scheme, or nothing.
 *
 * Wraps the catalogue lookup so the two call sites below don't each have to
 * handle its `null`: a custom colour, a catalogue that hasn't loaded, and a
 * codeless paint renamed out of the catalogue all mean "no button", never a
 * button wired to nothing.
 */
function PaintToggle({
  paint,
  dbPaints,
}: {
  paint: SchemePaint | MixComponent;
  dbPaints: BrowsePaint[] | null;
}) {
  const id = cataloguePaintId(paint, dbPaints);
  if (!id) return null;
  // `sm` throughout the visualiser: rows are dense, and a mixed entry carries
  // one of these per ingredient. 24px is the WCAG 2.5.8 floor, not a preference.
  return <CollectionToggle paintId={id} paintName={paint.name} size="sm" plain />;
}

/**
 * One paint within an element, on two lines: name, owned/wanted and role, then
 * maker and row actions. A mix adds its ingredient list with the parts ratio.
 *
 * The role is one control: the pill *is* the select. It used to be a tag beside
 * the name and a select under it, saying the same word twice on every row.
 *
 * The actions stay hidden until the row is hovered or has focus, and are always
 * there where nothing can hover. They keep their space, so nothing moves.
 *
 * The swatch shows `displayHex`, the blended colour, rather than being sliced
 * into per-component slivers: 28px across three paints is unreadable, and it
 * would contradict the single colour the bar shows for the same entry.
 */
export function LayerRow({
  paint,
  index,
  count,
  hot,
  hover,
  dbPaints,
  loadError,
  handle,
  dragging,
  style,
  onRemove,
  onSetRole,
  onSetParts,
  onSetMedium,
  onAddMix,
  onRemoveMix,
  onSetNote,
}: {
  paint: SchemePaint;
  index: number;
  count: number;
  hot: boolean;
  hover: HoverHandlers;
  dbPaints: BrowsePaint[] | null;
  loadError: boolean;
  /** Makes the swatch the handle the row is dragged by. */
  handle: DragHandleProps;
  dragging: boolean;
  /** Where a drag in progress has put this row. */
  style?: CSSProperties;
  onRemove: () => void;
  onSetRole: (role: SchemeRole) => void;
  /** Slot 0 is the primary paint; slot `i + 1` is its `mix[i]`. */
  onSetParts: (slot: number, parts: number) => void;
  onSetMedium: (slot: number, medium: boolean) => void;
  onAddMix: (component: Omit<MixComponent, "parts">) => void;
  onRemoveMix: (index: number) => void;
  onSetNote: (note: string) => void;
}) {
  const [mixOpen, setMixOpen] = useState(false);
  /** The ingredient list, which starts closed: the row names the mix already. */
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const noteBtnRef = useRef<HTMLButtonElement>(null);
  const mixBtnRef = useRef<HTMLButtonElement>(null);
  const mixBoxRef = useRef<HTMLDivElement>(null);

  const role = roleOf(paint);
  const mixed = hasMix(paint);
  const meta = paintMeta({ ...paint, code: paintCode(paint, dbPaints) });
  const ratio = ratioLabel(paint);
  const hex = displayHex(paint);
  const showCustom = paint.custom && paint.brand && paint.brand !== "custom";
  const mixFull = (paint.mix?.length ?? 0) >= MAX_MIX_COMPONENTS;
  const showNote = noteOpen || Boolean(paint.note);
  return (
    <li
      className={`group grid grid-cols-[42px_minmax(0,1fr)_auto] gap-x-2.5 rounded-lg py-1.5 pl-0.5 pr-2 transition-colors ${
        dragging ? "relative z-10 bg-muted shadow-lg" : hot ? "bg-muted" : "hover:bg-muted"
      }`}
      style={style}
      onPointerEnter={() => hover.mark(paint.id)}
      onPointerLeave={hover.unmark}
    >
      {/* `touch-none` is what lets a finger drag from here; anywhere else on
          the row still scrolls the page. */}
      <button
        type="button"
        {...handle}
        disabled={count < 2}
        aria-label={`Reorder ${paint.name}, ${index + 1} of ${count}`}
        title="Drag to reorder"
        className={`row-span-2 mt-1.5 flex h-8 touch-none select-none items-center gap-0.5 self-start rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default ${
          dragging ? "cursor-grabbing" : "cursor-grab"
        }`}
      >
        <span className={`text-muted-foreground ${count < 2 ? "invisible" : ""}`}>
          <GripIcon />
        </span>
        <span
          className="h-7 w-7 flex-none rounded-md ring-1 ring-inset ring-black/15"
          style={{ background: hex }}
        />
      </button>
      <div className="flex min-w-0 items-center gap-1.5 text-[13.5px] font-medium">
        <span className="min-w-0 truncate" title={mixName(paint)}>
          {mixName(paint)}
        </span>
        {ratio && (
          <span className="flex-none rounded bg-muted-foreground/15 px-1 font-mono text-[10px] tabular-nums text-muted-foreground">
            {ratio}
          </span>
        )}
      </div>
      <div className="flex items-center justify-end gap-1.5">
        {/* A mixed entry has none here: each of its ingredients carries its
            own, in the list below, and `components()` includes the primary, so
            one here would offer the primary a second time. Never among the
            actions either: those hide until hover, and a hidden ✓ would hide
            whether you already own the paint. */}
        {mixed ? null : <PaintToggle paint={paint} dbPaints={dbPaints} />}
        <span
          className="sv-role-select relative inline-flex w-[102px] rounded-full"
          style={{ ["--role-c" as string]: role.cssVar } as CSSProperties}
        >
          <select
            value={paint.role}
            onChange={(e) => onSetRole(e.target.value as SchemeRole)}
            aria-label={`Role of ${paint.name}`}
            className="h-6 w-full appearance-none rounded-full bg-transparent pl-2.5 pr-6 text-[11.5px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {ROLE_KEYS.map((k) => (
              <option key={k} value={k}>
                {ROLES[k].label}
              </option>
            ))}
          </select>
          <span className="pointer-events-none absolute right-2 top-1.5">
            <ChevronIcon className="h-3 w-3" />
          </span>
        </span>
      </div>

      <div className="col-start-2 min-w-0 self-center truncate text-xs text-muted-foreground">
        {/* A mix's makers are on its ingredient lines; one here would only be
            the first paint's. */}
        {mixed && (
          <button
            type="button"
            onClick={() => setDetailsOpen((v) => !v)}
            aria-expanded={detailsOpen}
            aria-label={`${components(paint).length} paints in the ${paint.name} mix`}
            className="-ml-1 flex h-6 items-center gap-1 rounded-md px-1 hover:bg-foreground/10 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {components(paint).length} paints
            <span className={`transition-transform ${detailsOpen ? "" : "-rotate-90"}`}>
              <ChevronIcon className="h-3 w-3" />
            </span>
          </button>
        )}
        {!mixed && meta}
        {!mixed && showCustom && " · custom"}
      </div>
      <div className="flex items-center justify-end opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100">
        {mixFull ? (
          <span className="px-1.5 text-xs text-muted-foreground">Mix full</span>
        ) : (
          <button
            ref={mixBtnRef}
            onClick={() => setMixOpen((v) => !v)}
            aria-expanded={mixOpen}
            aria-label={`Mix a paint into ${paint.name}`}
            title="Mix in another paint"
            className="h-6 rounded-md px-1.5 text-xs text-muted-foreground hover:bg-foreground/10 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Mix
          </button>
        )}
        <button
          ref={noteBtnRef}
          onClick={() => setNoteOpen((v) => !v)}
          aria-expanded={noteOpen}
          aria-label={`Note on ${paint.name}: ${paint.note ? "edit" : "add"}`}
          title={paint.note ? "Edit the note" : "Add a note"}
          className="h-6 rounded-md px-1.5 text-xs text-muted-foreground hover:bg-foreground/10 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Note
        </button>
        <IconBtn label="Remove paint" danger onClick={onRemove}>
          ✕
        </IconBtn>
      </div>

      <div className="col-span-2 col-start-2 min-w-0 empty:hidden">
        {mixed && detailsOpen && (
          <ul className="mt-1 space-y-1 border-l border-border pl-2">
            {components(paint).map((c, slot) => {
              const maker = isCustomColour(c)
                ? "Custom colour"
                : makerLabel({ brand: c.brand, code: paintCode(c, dbPaints) });
              return (
                <li key={slot} className="flex items-center gap-1.5 text-[11.5px]">
                  <span
                    className={`h-3.5 w-3.5 flex-none rounded-sm ring-1 ring-inset ring-black/15 ${c.medium ? "opacity-40" : ""}`}
                    style={{ background: c.hex }}
                  />
                  {/* The maker goes under the name: beside it, the parts input and
                      toggles leave no room for both. */}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{c.name}</span>
                    <span className="block truncate text-[10.5px] text-muted-foreground">
                      {maker}
                    </span>
                  </span>
                  <input
                    type="number"
                    min={0.5}
                    step={0.5}
                    inputMode="decimal"
                    value={c.parts}
                    onChange={(e) => {
                      const next = parseFloat(e.target.value);
                      // An emptied number input reads as "", so `parseFloat` gives
                      // NaN — writing that would divide the blend by zero.
                      if (Number.isFinite(next)) onSetParts(slot, next);
                    }}
                    aria-label={`Parts of ${c.name}`}
                    className="w-12 flex-none rounded-md border border-input bg-background px-1 py-0.5 text-[11px] tabular-nums"
                  />
                  <label className="flex flex-none items-center gap-1 text-[10.5px] text-muted-foreground">
                    <input
                      type="checkbox"
                      checked={Boolean(c.medium)}
                      onChange={(e) => onSetMedium(slot, e.target.checked)}
                      aria-label={`${c.name} is a medium or thinner — thins without tinting`}
                    />
                    thins
                  </label>
                  {/* Each ingredient is a real paint you can own, and this is
                      where a mix's toggles live — up beside the title they pushed
                      "Nuln Oil + Lahmian …" into truncating. A medium gets one
                      too: you still have to buy Lahmian Medium. */}
                  <PaintToggle paint={c} dbPaints={dbPaints} />
                  {slot > 0 ? (
                    <IconBtn
                      label={`Remove ${c.name} from the mix`}
                      danger
                      onClick={() => onRemoveMix(slot - 1)}
                    >
                      ✕
                    </IconBtn>
                  ) : (
                    // Keeps the parts inputs in one column; the primary is removed
                    // with the row's own "Remove paint".
                    <span className="h-6 w-6 flex-none" />
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {mixOpen && !mixFull && (
          // Wrapping div rather than a prop on `AddPaint`: focusout bubbles, so
          // this catches focus leaving *any* of the picker's parts — the search
          // box, the "Custom" toggle, the custom-colour panel — while moving
          // between them keeps it open.
          <div
            ref={mixBoxRef}
            onBlur={(e) => {
              if (focusLeft(e, mixBoxRef.current, mixBtnRef.current)) setMixOpen(false);
            }}
          >
            <AddPaint
              dbPaints={dbPaints}
              loadError={loadError}
              defaultRole={paint.role}
              compact
              autoFocus
              placeholder="Add a paint to the mix…"
              onAdd={(p) => {
                // A mix component has no role of its own — it's part of one entry.
                onAddMix({
                  name: p.name,
                  brand: p.brand,
                  range: p.range,
                  hex: p.hex,
                  ...(p.code ? { code: p.code } : {}),
                  ...(p.custom ? { custom: true as const } : {}),
                });
                setMixOpen(false);
                // Setting its ratio is what comes next.
                setDetailsOpen(true);
              }}
            />
          </div>
        )}

        {showNote &&
          (noteOpen ? (
            <textarea
              rows={2}
              value={paint.note ?? ""}
              onChange={(e) => onSetNote(e.target.value)}
              onBlur={(e) => {
                if (focusLeft(e, e.currentTarget, noteBtnRef.current)) setNoteOpen(false);
              }}
              // Mirrors the importer's cap, so the browser stops the user at the
              // same number rather than letting the text vanish on reload.
              maxLength={MAX_NOTE}
              aria-label={`Note for ${paint.name}`}
              placeholder="e.g. airbrush over the upper 75%"
              className="mt-1 w-full resize-none rounded-md border border-input bg-background px-2 py-1 text-[12px] outline-none focus:border-primary focus:ring-2 focus:ring-accent"
            />
          ) : (
            <p className="mt-0.5 text-[11.5px] italic text-muted-foreground">{paint.note}</p>
          ))}
      </div>
    </li>
  );
}
