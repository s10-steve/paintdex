"use client";

import { useRef, useState, type FocusEvent } from "react";
import type { BrowsePaint } from "@/lib/paints/types";
import { cataloguePaintId, paintCode } from "@/lib/paints/catalogue-match";
import { components, displayHex, hasMix, mixName, ratioLabel } from "@/lib/scheme/mix";
import {
  MAX_MIX_COMPONENTS,
  MAX_NOTE,
  ROLES,
  ROLE_KEYS,
  paintMeta,
  roleOf,
  type MixComponent,
  type SchemePaint,
  type SchemeRole,
} from "@/lib/scheme/types";
import type { HoverHandlers } from "../scheme-bars";
import { AddPaint } from "./add-paint";
import { IconBtn } from "./icon-btn";
import { RoleTag } from "./role-tag";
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
  return <CollectionToggle paintId={id} paintName={paint.name} size="sm" />;
}

/**
 * One paint within an element: swatch, name/meta, role, row actions — and, when
 * the entry is a mix, the ingredient list with its parts ratio.
 *
 * The swatch shows `displayHex`, the blended colour, rather than being sliced
 * into per-component slivers: 26px across three paints is unreadable, and it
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
  onMove,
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
  onMove: (dir: -1 | 1) => void;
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
  const [noteOpen, setNoteOpen] = useState(false);
  const noteBtnRef = useRef<HTMLButtonElement>(null);
  const mixBtnRef = useRef<HTMLButtonElement>(null);
  const mixBoxRef = useRef<HTMLDivElement>(null);

  const role = roleOf(paint);
  const mixed = hasMix(paint);
  // A mix shows each code on its ingredient line instead, like the toggles.
  const meta = paintMeta({ ...paint, code: mixed ? undefined : paintCode(paint, dbPaints) });
  const ratio = ratioLabel(paint);
  const hex = displayHex(paint);
  const showCustom = paint.custom && paint.brand && paint.brand !== "custom";
  const mixFull = (paint.mix?.length ?? 0) >= MAX_MIX_COMPONENTS;
  const showNote = noteOpen || Boolean(paint.note);
  return (
    <li
      className={`group grid grid-cols-[auto_1fr_auto] items-start gap-2.5 rounded-lg px-2 py-1.5 transition-colors ${hot ? "bg-muted" : "hover:bg-muted"}`}
      onPointerEnter={() => hover.mark(paint.id)}
      onPointerLeave={hover.unmark}
    >
      <span
        className="mt-0.5 h-[26px] w-[26px] flex-none rounded-md ring-1 ring-inset ring-black/15"
        style={{ background: hex }}
      />
      <div className="min-w-0">
        <div className="flex min-w-0 items-center gap-1.5 text-[13.5px] font-medium">
          <span className="min-w-0 truncate">{mixName(paint)}</span>
          {ratio && (
            <span className="flex-none rounded bg-muted-foreground/15 px-1 font-mono text-[10px] tabular-nums text-muted-foreground">
              {ratio}
            </span>
          )}
          <RoleTag role={role} />
        </div>
        <div className="truncate text-[11.5px] text-muted-foreground">
          {meta}
          {mixed && <span className="text-muted-foreground/70"> · blend</span>}
          {showCustom && <span className="text-muted-foreground/70"> · custom</span>}
        </div>

        {mixed && (
          <ul className="mt-1 space-y-1 border-l border-border pl-2">
            {components(paint).map((c, slot) => {
              const code = paintCode(c, dbPaints);
              return (
                <li key={slot} className="flex items-center gap-1.5 text-[11.5px]">
                  <span
                    className={`h-3.5 w-3.5 flex-none rounded-sm ring-1 ring-inset ring-black/15 ${c.medium ? "opacity-40" : ""}`}
                    style={{ background: c.hex }}
                  />
                  {/* The code goes under the name: beside it, the parts input and
                      toggles leave no room for both. */}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{c.name}</span>
                    {code && (
                      <span className="block truncate text-[10.5px] text-muted-foreground">{code}</span>
                    )}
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

        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          <select
            value={paint.role}
            onChange={(e) => onSetRole(e.target.value as SchemeRole)}
            aria-label="Layer role"
            className="rounded-md border border-input bg-muted px-1 py-0.5 text-[11px] text-muted-foreground"
          >
            {ROLE_KEYS.map((k) => (
              <option key={k} value={k}>
                {ROLES[k].label}
              </option>
            ))}
          </select>
          {mixFull ? (
            <span className="text-[11px] text-muted-foreground/70">Mix full</span>
          ) : (
            <button
              ref={mixBtnRef}
              onClick={() => setMixOpen((v) => !v)}
              aria-expanded={mixOpen}
              aria-label={`Add a paint to the ${paint.name} mix`}
              className="text-[11.5px] font-semibold text-accent-foreground hover:underline"
            >
              + Mix
            </button>
          )}
          <button
            ref={noteBtnRef}
            onClick={() => setNoteOpen((v) => !v)}
            aria-expanded={showNote}
            aria-label={`${paint.note ? "Edit" : "Add"} a note for ${paint.name}`}
            className="text-[11.5px] font-semibold text-accent-foreground hover:underline"
          >
            {paint.note ? "Note" : "+ Note"}
          </button>
        </div>

        {mixOpen && !mixFull && (
          // Wrapping div rather than a prop on `AddPaint`: focusout bubbles, so
          // this catches focus leaving *any* of the picker's parts — the search
          // box, the "+ Custom" toggle, the custom-colour panel — while moving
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
      {/* The third column holds both, so a mixed row costs no empty grid track
          — a fourth `auto` column would collapse to zero width but still pay
          its gap on both sides. */}
      <div className="flex flex-none items-start gap-1.5">
        {/* A mixed entry has none here: each of its ingredients carries its
            own, up in the list above, and `components()` includes the primary
            — so one here would offer the primary a second time. */}
        {mixed ? null : <PaintToggle paint={paint} dbPaints={dbPaints} />}
        {/* Deliberately a sibling of the toggle, not inside this cluster: it
            fades to 40% until hover, which is right for actions and wrong for
            state — a faded ✓ would hide whether you already own the paint. */}
        <div className="flex gap-0.5 opacity-40 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
          <IconBtn label="Move up (towards base)" disabled={index === 0} onClick={() => onMove(-1)}>
            ↑
          </IconBtn>
          <IconBtn
            label="Move down (towards highlight)"
            disabled={index === count - 1}
            onClick={() => onMove(1)}
          >
            ↓
          </IconBtn>
          <IconBtn label="Remove paint" danger onClick={onRemove}>
            ✕
          </IconBtn>
        </div>
      </div>
    </li>
  );
}
