/**
 * @vitest-environment jsdom
 *
 * The close-on-blur timer behind all three search boxes, driven through each
 * one, because the bug was in how each box wired it up: a timer nobody could
 * cancel closed a list the user had just come back to, and fired after the box
 * was gone. That last one failed CI at random with every test passing.
 */
import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { AddPaint } from "@/components/scheme/add-paint";
import { HomeSearch } from "@/components/home-search";
import { PaintSearchBox } from "@/components/paint-search-box";
import type { BrowsePaint } from "@/lib/paints/types";

const PAINTS = vi.hoisted(() => [
  {
    id: "a",
    name: "Blue Horror",
    brand: "Warhammer",
    range: "Base",
    type: "opaque",
    hex: "#123456",
    discontinued: false,
    family: "blue",
    l: 40,
  },
]) as unknown as BrowsePaint[];

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/hooks/use-browse-index", () => ({
  useBrowseIndex: () => ({ paints: PAINTS, loadError: false }),
}));

const BOXES = [
  [
    "the visualiser's picker",
    () => <AddPaint dbPaints={PAINTS} loadError={false} defaultRole="base" onAdd={() => {}} />,
  ],
  [
    "the browse search",
    () => (
      <PaintSearchBox
        value="blue"
        onChange={() => {}}
        onPick={() => {}}
        paints={PAINTS}
        loadError={false}
      />
    ),
  ],
  ["the homepage search", () => <HomeSearch />],
] as const;

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe.each(BOXES)("%s", (_name, box) => {
  const openList = () => {
    const view = render(box());
    const input = screen.getByRole("combobox");
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "blue" } });
    expect(input.getAttribute("aria-expanded")).toBe("true");
    return { input, unmount: view.unmount };
  };

  it("closes shortly after losing focus, not at once", () => {
    const { input } = openList();
    fireEvent.blur(input);
    // Still there for the click that caused the blur.
    expect(input.getAttribute("aria-expanded")).toBe("true");
    act(() => void vi.advanceTimersByTime(200));
    expect(input.getAttribute("aria-expanded")).toBe("false");
  });

  it("stays open when focus comes straight back", () => {
    const { input } = openList();
    fireEvent.blur(input);
    fireEvent.focus(input);
    act(() => void vi.advanceTimersByTime(200));
    expect(input.getAttribute("aria-expanded")).toBe("true");
  });

  it("leaves no timer behind when it is removed", () => {
    const { input, unmount } = openList();
    fireEvent.blur(input);
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
