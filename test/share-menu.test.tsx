/**
 * @vitest-environment jsdom
 *
 * The scheme bar's Share menu. The image item's verb matters: "Create" promises
 * a blank studio, so a scheme that already has a photo should say "Edit" instead
 * of surprising you with your own model. So does what the link half offers:
 * "Create" must never be on screen for a link that already exists.
 */
import { describe, it, expect, afterEach, vi } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import { ShareMenu } from "@/components/scheme/share-menu";
import type { SchemeRow } from "@/lib/supabase/types";

const noop = () => {};

function menu(props: Partial<React.ComponentProps<typeof ShareMenu>> = {}) {
  const all = {
    activeRow: null,
    signedIn: false,
    canMakeImage: true,
    hasImage: false,
    shareBusy: false,
    copied: false,
    onOpenStudio: noop,
    onTogglePublished: noop,
    onCopyLink: noop,
    ...props,
  };
  const view = render(<ShareMenu {...all} />);
  return {
    /** Re-render with some props changed, as a publish landing does. */
    update: (next: Partial<typeof all>) => view.rerender(<ShareMenu {...all} {...next} />),
  };
}

const button = (name: string) => screen.getByRole("button", { name }) as HTMLButtonElement;
const open = () => fireEvent.click(button("Share"));

const row = (over: Partial<SchemeRow> = {}) =>
  ({ id: "r1", is_public: false, share_slug: null, title: "s", ...over }) as SchemeRow;

afterEach(cleanup);

describe("ShareMenu image", () => {
  it("offers to create one when there is no image", () => {
    menu();
    open();
    expect(button("Create image")).toBeTruthy();
  });

  it("offers to edit the one that exists", () => {
    menu({ hasImage: true });
    open();
    expect(button("Edit image")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Create image" })).toBeNull();
  });

  it("closes and hands focus back to Share before the studio opens", () => {
    // The studio returns focus to whatever had it, and the item is gone by then.
    let focused: Element | null = null;
    menu({ onOpenStudio: () => (focused = document.activeElement) });
    open();
    fireEvent.click(button("Create image"));
    expect(focused).toBe(button("Share"));
    expect(screen.queryByRole("button", { name: "Create image" })).toBeNull();
  });

  it("has nothing to share in an empty scheme", () => {
    menu({ canMakeImage: false, hasImage: true });
    expect(button("Share").disabled).toBe(true);
  });
});

describe("ShareMenu link", () => {
  it("keeps the link's wording independent of the image", () => {
    menu({ hasImage: true, activeRow: row(), signedIn: true });
    open();
    expect(button("Create public link").disabled).toBe(false);
  });

  it("says a link needs an account", () => {
    menu();
    open();
    expect(button("Sign in to create a public link").disabled).toBe(true);
  });

  it("shows the link itself once it exists, and how to stop", () => {
    const onTogglePublished = vi.fn();
    menu({ activeRow: row({ is_public: true, share_slug: "s-123" }), signedIn: true, onTogglePublished });
    open();
    expect((screen.getByLabelText("Share link") as HTMLInputElement).value).toMatch(/\/scheme\/s-123$/);
    expect(screen.queryByRole("button", { name: "Create public link" })).toBeNull();
    fireEvent.click(button("Stop sharing"));
    expect(onTogglePublished).toHaveBeenCalledTimes(1);
  });

  it("moves focus to Copy link when publishing lands", () => {
    // The button that asked for it has just been replaced by the link.
    const { update } = menu({ activeRow: row(), signedIn: true });
    open();
    fireEvent.click(button("Create public link"));
    update({ activeRow: row({ is_public: true, share_slug: "s-123" }), signedIn: true });
    expect(document.activeElement).toBe(button("Copy link"));
  });

  it("can still stop sharing a scheme that has been emptied", () => {
    menu({ canMakeImage: false, activeRow: row({ is_public: true, share_slug: "s-123" }), signedIn: true });
    open();
    expect(button("Create image").disabled).toBe(true);
    expect(button("Stop sharing")).toBeTruthy();
  });
});
