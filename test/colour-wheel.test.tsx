/**
 * @vitest-environment jsdom
 *
 * The wheel card: the legend and the disc have to show the same thing, and a
 * highlight from anywhere else on the page has to reach it.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ColourWheel } from "@/components/scheme/colour-wheel";
import type { SchemeElement, SchemePaint } from "@/lib/scheme/types";
import type { WheelMode } from "@/lib/scheme/wheel";

const paint = (id: string, name: string, hex: string): SchemePaint => ({
  id, name, hex, brand: "B", range: "R", role: "base",
});
const ELEMENTS: SchemeElement[] = [
  { id: "brass", name: "Brass", paints: [paint("p1", "Bronze", "#8A5A2B"), paint("p2", "Patina", "#30B8A0")] },
  { id: "cloth", name: "Cloth", paints: [paint("p3", "Red", "#A02020")] },
];

const hover = { enter: vi.fn(), move: vi.fn(), leave: vi.fn(), mark: vi.fn(), unmark: vi.fn() };

function wheel(mode: WheelMode, hovered: string | null = null, onModeChange = vi.fn()) {
  const { container } = render(
    <ColourWheel elements={ELEMENTS} mode={mode} onModeChange={onModeChange} hovered={hovered} hover={hover} />,
  );
  return { onModeChange, count: (sel: string) => container.querySelectorAll(sel).length, container };
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("ColourWheel", () => {
  it("by element, shows merged dots in both the disc and the legend", () => {
    const { count } = wheel("elements");
    expect(count("[data-dot=element]")).toBe(2);
    expect(count("[data-legend=average]")).toBe(2);
    expect(count("[data-legend=paint]")).toBe(0);
  });

  it("by paint, shows the paints in both", () => {
    const { count } = wheel("paints");
    expect(count("[data-dot=paint]")).toBe(3);
    expect(count("[data-legend=paint]")).toBe(3);
    expect(count("[data-legend=average]")).toBe(0);
  });

  it("puts the dots before the name", () => {
    wheel("paints");
    const row = screen.getByRole("button", { name: "Brass" });
    expect(row.lastElementChild?.textContent).toBe("Brass");
  });

  it("opens an element up into its paints from the legend", () => {
    const { count } = wheel("elements");
    fireEvent.focus(screen.getByRole("button", { name: "Brass" }));
    expect(count("[data-dot=part]")).toBe(2);
    expect(screen.getByRole("button", { name: "Brass" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("names the paint being pointed at elsewhere on the page", () => {
    wheel("paints", "p2");
    expect(screen.getByText("Patina")).toBeTruthy();
    expect(screen.queryByText("Bronze")).toBeNull();
  });

  it("asks for the other view", () => {
    const { onModeChange } = wheel("elements");
    fireEvent.click(screen.getByRole("button", { name: "Paints" }));
    expect(onModeChange).toHaveBeenCalledWith("paints");
  });
});
