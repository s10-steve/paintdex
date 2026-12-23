"use client";

import { useDragReorder, type DragHandleProps } from "@/hooks/use-drag-reorder";
import type { BrowsePaint } from "@/lib/paints/types";
import {
  roleOf,
  type MixComponent,
  type SchemeElement,
  type SchemePaint,
  type SchemeRole,
} from "@/lib/scheme/types";
import type { CSSProperties } from "react";
import type { HoverHandlers } from "../scheme-bars";
import { AddPaint } from "./add-paint";
import { IconBtn } from "./icon-btn";
import { GripIcon } from "./icons";
import { LayerRow } from "./layer-row";

/**
 * The editor's mutations, grouped into one object so `ElementCard` takes a
 * handful of props rather than eight separate callbacks. Every handler is keyed
 * by element id (and paint id where relevant), which is also how the
 * visualiser's own state updaters are shaped — so it can pass them straight
 * through without per-row closures.
 */
export type ElementHandlers = {
  rename: (elementId: string, name: string) => void;
  /** To a position in the scheme, counted from the largest area. */
  move: (elementId: string, index: number) => void;
  remove: (elementId: string) => void;
  addPaint: (elementId: string, paint: Omit<SchemePaint, "id">) => void;
  /** To a position in the element's list, counted from the base. */
  movePaint: (elementId: string, paintId: string, index: number) => void;
  removePaint: (elementId: string, paintId: string) => void;
  setRole: (elementId: string, paintId: string, role: SchemeRole) => void;
  /** Slot 0 is the primary paint; slot `i + 1` is its `mix[i]`. */
  setParts: (elementId: string, paintId: string, slot: number, parts: number) => void;
  setMedium: (elementId: string, paintId: string, slot: number, medium: boolean) => void;
  addMixComponent: (
    elementId: string,
    paintId: string,
    component: Omit<MixComponent, "parts">,
  ) => void;
  removeMixComponent: (elementId: string, paintId: string, index: number) => void;
  setNote: (elementId: string, paintId: string, note: string) => void;
};

/** First paint in an element is a base; subsequent additions default to layer. */
function defaultRole(element: SchemeElement): SchemeRole {
  return element.paints.some((p) => roleOf(p).solid) ? "layer" : "base";
}

/** One element (armour, robes, lenses…): its name, its paint stack, its actions. */
export function ElementCard({
  element,
  index,
  count,
  dbPaints,
  loadError,
  hovered,
  hover,
  handlers,
  autoFocus = false,
  handle,
  dragging = false,
  style,
}: {
  element: SchemeElement;
  index: number;
  count: number;
  dbPaints: BrowsePaint[] | null;
  loadError: boolean;
  hovered: string | null;
  hover: HoverHandlers;
  handlers: ElementHandlers;
  /** Start in the paint search: an element that has just been added. */
  autoFocus?: boolean;
  /** Makes the grip beside the name reorder the elements. */
  handle?: DragHandleProps;
  dragging?: boolean;
  /** Where a drag in progress has put this card. */
  style?: CSSProperties;
}) {
  const id = element.id;
  const { listRef, draggingId, handleProps, rowStyle } = useDragReorder<HTMLUListElement>(
    element.paints.map((p) => p.id),
    (paintId, to) => handlers.movePaint(id, paintId, to),
  );
  return (
    <section
      aria-label={element.name || "Unnamed element"}
      className={`relative rounded-xl border border-border transition-colors focus-within:z-10 has-[[data-grip]:hover]:bg-muted ${
        dragging ? "z-20 bg-muted shadow-xl" : "bg-card shadow-sm"
      }`}
      style={style}
    >
      <div className="flex items-center gap-1 pb-1 pl-1.5 pr-3 pt-2.5">
        {/* Kept when it's the only element, so its name doesn't shift. */}
        <button
          type="button"
          {...handle}
          // Hovering this lights the whole card up: it's what would move.
          data-grip
          disabled={!handle || count < 2}
          aria-label={`Reorder ${element.name || "Unnamed element"}, ${index + 1} of ${count}`}
          title="Drag to reorder"
          className={`flex h-8 w-6 flex-none touch-none select-none items-center justify-center rounded-md text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:invisible ${
            dragging ? "cursor-grabbing" : "cursor-grab"
          }`}
        >
          <GripIcon />
        </button>
        <input
          value={element.name}
          onChange={(e) => handlers.rename(id, e.target.value)}
          aria-label="Element name"
          spellCheck={false}
          className="min-w-0 flex-1 rounded-md bg-transparent px-1.5 py-1 text-[15px] font-semibold tracking-tight outline-none hover:bg-muted focus:bg-background focus:ring-1 focus:ring-inset focus:ring-input"
        />
        <IconBtn label="Remove element" danger onClick={() => handlers.remove(id)}>
          ✕
        </IconBtn>
      </div>

      {/* No swatch strip, paint count or "base / highlight" caption: the rows
          below and the bars beside them already show all three, and anything
          here is repeated once per element. */}
      <ul ref={listRef} className="flex flex-col gap-0.5 px-1.5">
        {element.paints.map((paint, i) => (
          <LayerRow
            key={paint.id}
            paint={paint}
            index={i}
            count={element.paints.length}
            hot={hovered === paint.id}
            hover={hover}
            dbPaints={dbPaints}
            loadError={loadError}
            handle={handleProps(paint.id)}
            dragging={draggingId === paint.id}
            style={rowStyle(paint.id)}
            onRemove={() => handlers.removePaint(id, paint.id)}
            onSetRole={(role) => handlers.setRole(id, paint.id, role)}
            onSetParts={(slot, parts) => handlers.setParts(id, paint.id, slot, parts)}
            onSetMedium={(slot, medium) => handlers.setMedium(id, paint.id, slot, medium)}
            onAddMix={(c) => handlers.addMixComponent(id, paint.id, c)}
            onRemoveMix={(i) => handlers.removeMixComponent(id, paint.id, i)}
            onSetNote={(note) => handlers.setNote(id, paint.id, note)}
          />
        ))}
      </ul>

      <AddPaint
        dbPaints={dbPaints}
        loadError={loadError}
        defaultRole={defaultRole(element)}
        autoFocus={autoFocus}
        onAdd={(p) => handlers.addPaint(id, p)}
      />
    </section>
  );
}
