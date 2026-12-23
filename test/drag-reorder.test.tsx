/**
 * @vitest-environment jsdom
 *
 * Reordering an element's paints by dragging a swatch, and from the keyboard.
 * jsdom has no layout, so the rows are given boxes: 50px each, stacked.
 */
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ElementCard } from "@/components/scheme/element-card";
import { useSchemeEditor } from "@/hooks/use-scheme-editor";
import { dropIndex, moveTo } from "@/lib/scheme/reorder";
import type { Scheme } from "@/lib/scheme/types";

const rows = [0, 50, 100, 150].map((top) => ({ top, height: 50 }));

describe("dropIndex", () => {
  it("stays put until an edge crosses a neighbour's middle", () => {
    expect(dropIndex(rows, 1, 24)).toBe(1);
    expect(dropIndex(rows, 1, 26)).toBe(2);
    expect(dropIndex(rows, 1, -24)).toBe(1);
    expect(dropIndex(rows, 1, -26)).toBe(0);
  });

  it("stops at the ends however far it's dragged", () => {
    expect(dropIndex(rows, 1, 9999)).toBe(3);
    expect(dropIndex(rows, 2, -9999)).toBe(0);
  });

  it("lets a short row pass a tall one from halfway", () => {
    expect(dropIndex([{ top: 0, height: 50 }, { top: 50, height: 200 }], 0, 101)).toBe(1);
  });
});

describe("moveTo", () => {
  const items = ["a", "b", "c", "d"].map((id) => ({ id }));
  const order = (id: string, i: number) => moveTo(items, id, i).map((x) => x.id).join("");

  it("moves an item to a position and shifts the rest", () => {
    expect(order("a", 2)).toBe("bcad");
    expect(order("d", 1)).toBe("adbc");
    expect(order("b", 99)).toBe("acdb");
  });

  it("returns the same array when nothing moves", () => {
    expect(moveTo(items, "b", 1)).toBe(items);
    expect(moveTo(items, "gone", 1)).toBe(items);
  });
});

describe("dragging a paint", () => {
  const changed = vi.fn();
  const hover = { enter() {}, move() {}, leave() {}, mark() {}, unmark() {} };

  function Editor() {
    const [scheme, setScheme] = useState<Scheme>({
      title: "",
      elements: [
        {
          id: "e",
          name: "Armour",
          paints: ["Red", "Green", "Blue"].map((name) => ({
            id: name, name, brand: "B", range: "R", hex: "#123456", role: "layer" as const,
          })),
        },
      ],
    });
    const { elementHandlers } = useSchemeEditor((next) => {
      changed();
      setScheme(next);
    });
    return (
      <ElementCard
        element={scheme.elements[0]} index={0} count={1} dbPaints={[]} loadError={false}
        hovered={null} hover={hover} handlers={elementHandlers}
      />
    );
  }

  const handles = () => screen.getAllByRole("button", { name: /^Reorder (Red|Green|Blue)/ });
  const order = () => handles().map((h) => h.getAttribute("aria-label")?.split(/[ ,]/)[1]);
  const grab = (i: number) =>
    fireEvent.pointerDown(handles()[i], { button: 0, clientY: i * 50 + 25, pointerId: 1 });

  beforeEach(() => {
    changed.mockClear();
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      const i = this.tagName === "LI" ? [...(this.parentElement?.children ?? [])].indexOf(this) : 0;
      return new DOMRect(0, i * 50, 100, 50);
    });
    render(<Editor />);
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("changes the scheme once, on the drop", () => {
    grab(0);
    fireEvent.pointerMove(handles()[0], { clientY: 70, pointerId: 1 });
    fireEvent.pointerMove(handles()[0], { clientY: 120, pointerId: 1 });
    expect(changed).not.toHaveBeenCalled();
    fireEvent.pointerUp(handles()[0], { pointerId: 1 });
    expect(order()).toEqual(["Green", "Blue", "Red"]);
    expect(changed).toHaveBeenCalledTimes(1);
  });

  it("puts it back on Escape, or if the browser takes the touch away", () => {
    for (const stop of [
      () => fireEvent.keyDown(window, { key: "Escape" }),
      () => fireEvent.pointerCancel(handles()[2], { pointerId: 1 }),
    ]) {
      grab(2);
      fireEvent.pointerMove(handles()[2], { clientY: 5, pointerId: 1 });
      stop();
      fireEvent.pointerUp(handles()[2], { pointerId: 1 });
    }
    expect(order()).toEqual(["Red", "Green", "Blue"]);
    expect(changed).not.toHaveBeenCalled();
  });

  it("doesn't touch the scheme on a plain click", () => {
    grab(1);
    fireEvent.pointerUp(handles()[1], { pointerId: 1 });
    expect(changed).not.toHaveBeenCalled();
  });

  it("moves with the arrow keys and keeps focus, stopping at the ends", () => {
    handles()[0].focus();
    fireEvent.keyDown(document.activeElement as Element, { key: "ArrowDown" });
    fireEvent.keyDown(document.activeElement as Element, { key: "ArrowDown" });
    fireEvent.keyDown(document.activeElement as Element, { key: "ArrowDown" });
    expect(order()).toEqual(["Green", "Blue", "Red"]);
    expect(document.activeElement).toBe(handles()[2]);
    expect(changed).toHaveBeenCalledTimes(2);
  });

  it("counts moves that arrive with the release, before anything re-renders", () => {
    grab(0);
    act(() => {
      handles()[0].dispatchEvent(new MouseEvent("pointermove", { bubbles: true, clientY: 120 }));
      handles()[0].dispatchEvent(new MouseEvent("pointerup", { bubbles: true }));
    });
    expect(order()).toEqual(["Green", "Blue", "Red"]);
  });

  it("has no arrow buttons left", () => {
    expect(screen.queryByRole("button", { name: /^Move/ })).toBeNull();
  });
});
