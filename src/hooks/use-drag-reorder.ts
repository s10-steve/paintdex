"use client";

/**
 * Drag-to-reorder for a short vertical list, by mouse, pen, touch or keyboard.
 *
 * Pointer events rather than HTML drag and drop, which doesn't exist on touch
 * screens. **The list isn't reordered until the drop**: rows are shifted with
 * transforms meanwhile, so a drag is one edit, one autosave, and Escape has
 * nothing to undo.
 *
 * The keyboard half is the arrow keys on a focused handle. It isn't an extra:
 * without it, order could only be changed with a pointer.
 */
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { dropIndex, type RowBox } from "@/lib/scheme/reorder";

type Drag = {
  id: string;
  from: number;
  to: number;
  dy: number;
  /** How far the rows it passes move: its own height plus the list's gap. */
  step: number;
};

export type DragHandleProps = {
  onPointerDown: (e: PointerEvent<HTMLElement>) => void;
  onPointerMove: (e: PointerEvent<HTMLElement>) => void;
  onPointerUp: () => void;
  onPointerCancel: () => void;
  onLostPointerCapture: () => void;
  onKeyDown: (e: KeyboardEvent<HTMLElement>) => void;
};

/** How near the top or bottom of the window a drag starts to scroll the page. */
const EDGE = 80;
/** Fastest it scrolls, in px a frame. */
const MAX_SCROLL = 14;

export function useDragReorder<L extends HTMLElement>(
  ids: string[],
  onMove: (id: string, index: number) => void,
) {
  const listRef = useRef<L>(null);
  // The ref is the drag; the state only draws it. A fast drag can deliver its
  // moves and its release before React has rendered any of them.
  const dragRef = useRef<Drag | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  /** Rows are measured once, at the start: the transforms would skew later readings. */
  const start = useRef<{ y: number; listTop: number; rows: RowBox[] } | null>(null);
  const pointerY = useRef(0);

  // Reordering moves the DOM node, which can drop its focus: put it back, or a
  // second press of the arrow key goes to the page.
  const refocus = useRef<HTMLElement | null>(null);
  const order = ids.join();
  useEffect(() => {
    refocus.current?.focus();
    refocus.current = null;
  }, [order]);

  const set = (next: Drag | null) => {
    dragRef.current = next;
    setDrag(next);
  };
  const cancel = () => {
    if (!start.current) return;
    start.current = null;
    set(null);
  };
  /** Put the dragged row back under the pointer, wherever the page has scrolled. */
  const track = () => {
    const s = start.current;
    const d = dragRef.current;
    if (!s || !d || !listRef.current) return;
    const scrolled = listRef.current.getBoundingClientRect().top - s.listTop;
    const dy = pointerY.current - s.y - scrolled;
    if (dy !== d.dy) set({ ...d, dy, to: dropIndex(s.rows, d.from, dy) });
  };

  const live = useRef({ cancel, track });
  useEffect(() => {
    live.current = { cancel, track };
  });

  const dragging = drag !== null;
  useEffect(() => {
    if (!dragging) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") live.current.cancel();
    };
    // Lists run past the screen, so holding a row near an edge scrolls there.
    // A pointer held still sends no moves, hence a frame loop and `track`.
    let frame = requestAnimationFrame(function step() {
      const y = pointerY.current;
      const past = y < EDGE ? y - EDGE : Math.max(0, y - (window.innerHeight - EDGE));
      if (past) {
        const by = Math.max(-1, Math.min(1, past / EDGE)) * MAX_SCROLL;
        window.scrollBy({ top: by, behavior: "instant" });
      }
      live.current.track();
      frame = requestAnimationFrame(step);
    });
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", onKey);
    };
  }, [dragging]);

  const handleProps = (id: string): DragHandleProps => ({
    onPointerDown: (e) => {
      const list = listRef.current;
      if (e.button !== 0 || !list || start.current) return;
      const rows = [...list.children].map((el) => {
        const { top, height } = el.getBoundingClientRect();
        return { top, height };
      });
      const from = ids.indexOf(id);
      if (from < 0 || rows.length !== ids.length) return;
      e.currentTarget.setPointerCapture?.(e.pointerId);
      pointerY.current = e.clientY;
      start.current = { y: e.clientY, listTop: list.getBoundingClientRect().top, rows };
      const gap = rows.length > 1 ? rows[1].top - rows[0].top - rows[0].height : 0;
      set({ id, from, to: from, dy: 0, step: rows[from].height + gap });
    },
    onPointerMove: (e) => {
      if (dragRef.current?.id !== id) return;
      pointerY.current = e.clientY;
      track();
    },
    onPointerUp: () => {
      const d = dragRef.current;
      cancel();
      if (d && d.to !== d.from) onMove(d.id, d.to);
    },
    onPointerCancel: cancel,
    onLostPointerCapture: cancel,
    onKeyDown: (e) => {
      if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
      e.preventDefault();
      const to = ids.indexOf(id) + (e.key === "ArrowUp" ? -1 : 1);
      if (dragRef.current || to < 0 || to >= ids.length) return;
      refocus.current = e.currentTarget;
      onMove(id, to);
    },
  });

  const rowStyle = (id: string): CSSProperties | undefined => {
    if (!drag) return undefined;
    if (id === drag.id) return { transform: `translateY(${drag.dy}px)`, transition: "none" };
    const i = ids.indexOf(id);
    const shift =
      i > drag.from && i <= drag.to ? -drag.step : i < drag.from && i >= drag.to ? drag.step : 0;
    // The transition exists only while dragging: on the drop the rows really
    // are where they were drawn, so animating back to zero would undo it.
    return { transform: `translateY(${shift}px)`, transition: "transform 150ms" };
  };

  return { listRef, draggingId: drag?.id ?? null, handleProps, rowStyle };
}
