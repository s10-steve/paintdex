/**
 * @vitest-environment jsdom
 *
 * `/my-paints`.
 *
 * The page is a join: the database stores catalogue ids and nothing else, so
 * every name, brand and swatch here comes from the browse index at render time.
 * That makes two things worth pinning that a simpler list wouldn't need — that
 * an id with no paint behind it any more still gets a row and a Remove button
 * rather than vanishing from a count that then doesn't add up, and that a
 * discontinued paint you own is *not* filtered out, since the catalogue-wide
 * default would hide it and there's no visible control to explain that.
 *
 * The rest is the manager's own behaviour: moving between the two lists,
 * removing, and filtering.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, cleanup, act, fireEvent, within } from "@testing-library/react";
import type { BrowsePaint } from "@/lib/paints/types";
import type { PaintStatus } from "@/lib/supabase/types";

let currentUser: { id: string } | null = { id: "user-1" };

vi.mock("@/components/auth/auth-provider", () => ({
  useAuth: () => ({
    configured: true,
    googleEnabled: true,
    gisReady: true,
    session: currentUser ? {} : null,
    user: currentUser,
    loading: false,
    signOut: async () => {},
  }),
}));

const paint = (
  id: string,
  name: string,
  brand: string,
  extra: Partial<BrowsePaint> = {},
): BrowsePaint =>
  ({
    id,
    name,
    brand,
    range: "Base",
    type: "base",
    hex: "#123456",
    discontinued: false,
    family: "blue",
    l: 40,
    ...extra,
  }) as BrowsePaint;

// Hexes are coherent with the families and L* values here, because the display
// options derive hue and chroma from them.
const CATALOGUE: BrowsePaint[] = [
  paint("citadel-abaddon-black", "Abaddon Black", "Citadel", {
    hex: "#231f20",
    family: "neutral",
    l: 8,
  }),
  paint("vallejo-white", "Vallejo White", "Vallejo", {
    hex: "#f2f2f0",
    family: "neutral",
    l: 95,
  }),
  paint("citadel-mephiston", "Mephiston Red", "Citadel", {
    hex: "#960c0c",
    family: "red",
    l: 30,
  }),
  paint("citadel-boltgun", "Boltgun Metal", "Citadel", { discontinued: true }),
];

vi.mock("@/hooks/use-browse-index", () => ({
  useBrowseIndex: () => ({ paints: CATALOGUE, loadError: false, loading: false }),
}));

let entries = new Map<string, PaintStatus>();
let phase: "off" | "loading" | "ready" | "failed" = "ready";
const setStatus = vi.fn();
const remove = vi.fn();
const reload = vi.fn();

vi.mock("@/components/collection/collection-provider", () => ({
  useCollection: () => ({
    enabled: true,
    ready: phase === "ready",
    phase,
    statusOf: (id: string) => entries.get(id) ?? null,
    entries,
    setStatus: (...a: unknown[]) => setStatus(...a),
    remove: (...a: unknown[]) => remove(...a),
    reload: (...a: unknown[]) => reload(...a),
    error: null,
    dismissError: () => {},
  }),
}));

const importCollection = vi.fn();
const removePaints = vi.fn();
vi.mock("@/lib/data/paint-collection", () => ({
  listCollection: vi.fn(),
  setPaintStatus: vi.fn(),
  removePaint: vi.fn(),
  importCollection: (...a: unknown[]) => importCollection(...a),
  removePaints: (...a: unknown[]) => removePaints(...a),
}));

const { PaintsManager } = await import("@/components/profile/paints-manager");

const ownedSection = () => screen.getByRole("region", { name: "Owned" });
const wishlistSection = () => screen.getByRole("region", { name: "Wishlist" });
/** The page shows one list at a time. */
const listButton = (name: "Owned" | "Wishlist") =>
  within(screen.getByRole("group", { name: "List" })).getByRole("button", {
    name: new RegExp(name),
  });
const showList = (name: "Owned" | "Wishlist") => fireEvent.click(listButton(name));
const openGroupMenu = () => fireEvent.click(screen.getByRole("button", { name: /^Group:/ }));

beforeEach(() => {
  currentUser = { id: "user-1" };
  entries = new Map();
  phase = "ready";
  importCollection.mockReset().mockResolvedValue(0);
  removePaints.mockReset().mockResolvedValue(undefined);
  setStatus.mockReset();
  remove.mockReset();
  reload.mockReset();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("empty state", () => {
  it("points at the browse grid when nothing is saved", () => {
    render(<PaintsManager />);
    expect(screen.getByText("No paints yet")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Browse paints" }).getAttribute("href")).toBe(
      "/paints",
    );
  });
});

describe("the two lists", () => {
  beforeEach(() => {
    entries = new Map([
      ["citadel-abaddon-black", "owned"],
      ["vallejo-white", "wishlist"],
    ]);
  });

  it("puts each paint under its own list", () => {
    render(<PaintsManager />);
    expect(within(ownedSection()).getByText("Abaddon Black")).toBeTruthy();
    expect(within(ownedSection()).queryByText("Vallejo White")).toBeNull();
    showList("Wishlist");
    expect(within(wishlistSection()).getByText("Vallejo White")).toBeTruthy();
    expect(screen.queryByText("Abaddon Black")).toBeNull();
  });

  it("says how many are in each, whichever is showing", () => {
    render(<PaintsManager />);
    expect(listButton("Owned").textContent).toContain("1");
    expect(listButton("Wishlist").textContent).toContain("1");
  });

  it("opens on the wishlist when that's all there is", () => {
    entries = new Map([["vallejo-white", "wishlist"]]);
    render(<PaintsManager />);
    expect(within(wishlistSection()).getByText("Vallejo White")).toBeTruthy();
  });

  it("moves an owned paint to the wishlist", async () => {
    render(<PaintsManager />);
    await act(async () =>
      screen.getByLabelText("Move to wishlist: Abaddon Black").click(),
    );
    expect(setStatus).toHaveBeenCalledWith("citadel-abaddon-black", "wishlist");
  });

  it("moves a wishlisted paint to owned", async () => {
    render(<PaintsManager />);
    showList("Wishlist");
    await act(async () => screen.getByLabelText("Move to owned: Vallejo White").click());
    expect(setStatus).toHaveBeenCalledWith("vallejo-white", "owned");
  });

  it("removes a paint", async () => {
    render(<PaintsManager />);
    await act(async () =>
      screen.getByLabelText("Remove Abaddon Black from your collection").click(),
    );
    expect(remove).toHaveBeenCalledWith("citadel-abaddon-black");
  });
});

describe("paints the catalogue no longer has", () => {
  it("shows the raw id with a Remove button rather than dropping it", async () => {
    entries = new Map([["some-brand-gone-2011", "owned"]]);
    render(<PaintsManager />);

    expect(screen.getByText("some-brand-gone-2011")).toBeTruthy();
    expect(screen.getByText("No longer in the catalogue")).toBeTruthy();

    await act(async () =>
      screen.getByLabelText("Remove some-brand-gone-2011 from your collection").click(),
    );
    expect(remove).toHaveBeenCalledWith("some-brand-gone-2011");
  });

  it("counts it, so the total matches what's on screen", () => {
    entries = new Map([
      ["citadel-abaddon-black", "owned"],
      ["some-brand-gone-2011", "owned"],
    ]);
    render(<PaintsManager />);
    expect(listButton("Owned").textContent).toContain("2");
  });
});

describe("discontinued paints", () => {
  it("shows one you own", () => {
    // `filterPaints` hides discontinued paints by default, which is right for
    // browsing and wrong here: this is a record of what you have, and the
    // control that would explain their absence is deliberately not rendered.
    entries = new Map([["citadel-boltgun", "owned"]]);
    render(<PaintsManager />);
    expect(within(ownedSection()).getByText("Boltgun Metal")).toBeTruthy();
  });
});

describe("filtering", () => {
  beforeEach(() => {
    entries = new Map([
      ["citadel-abaddon-black", "owned"],
      ["vallejo-white", "owned"],
    ]);
  });

  it("narrows the list by search text", () => {
    render(<PaintsManager />);
    fireEvent.change(screen.getByLabelText("Search your paints"), {
      target: { value: "abaddon" },
    });

    expect(within(ownedSection()).getByText("Abaddon Black")).toBeTruthy();
    expect(within(ownedSection()).queryByText("Vallejo White")).toBeNull();
  });

  it("narrows by brand, and offers only the brands actually in the collection", () => {
    render(<PaintsManager />);
    // Offering all forty-odd catalogue brands here would be a list of dead ends.
    expect(screen.getByLabelText("Vallejo")).toBeTruthy();
    expect(screen.queryByLabelText("Army Painter")).toBeNull();

    fireEvent.click(screen.getByLabelText("Vallejo"));
    expect(within(ownedSection()).getByText("Vallejo White")).toBeTruthy();
    expect(within(ownedSection()).queryByText("Abaddon Black")).toBeNull();
  });

  it("says a list is empty because of the filters, not because it's empty", () => {
    render(<PaintsManager />);
    fireEvent.change(screen.getByLabelText("Search your paints"), {
      target: { value: "nothing matches this" },
    });
    expect(within(ownedSection()).getByText("No matches")).toBeTruthy();
  });

  it("clears every filter at once", () => {
    render(<PaintsManager />);
    fireEvent.change(screen.getByLabelText("Search your paints"), {
      target: { value: "abaddon" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Clear all" }));

    expect(within(ownedSection()).getByText("Vallejo White")).toBeTruthy();
  });
});

describe("display options", () => {
  beforeEach(() => {
    entries = new Map([
      ["citadel-abaddon-black", "owned"],
      ["vallejo-white", "owned"],
      ["citadel-mephiston", "owned"],
    ]);
  });

  const listedNames = () =>
    within(ownedSection())
      .getAllByRole("link")
      .map((a) => a.textContent);

  it("opens grouped by brand and sorted by hue", () => {
    // The defaults are the recommendation, not a neutral starting point: brand
    // groups running round the spectrum are what makes the page read like a
    // paint rack.
    render(<PaintsManager />);
    openGroupMenu();
    expect((screen.getByLabelText("Brand") as HTMLInputElement).checked).toBe(true);

    const headings = within(ownedSection())
      .getAllByRole("heading")
      .map((h) => h.textContent);
    expect(headings).toEqual(["Citadel 2", "Vallejo 1"]);

    // Within Citadel: the red first, then the near-neutral black — hue order,
    // where A–Z would have put Abaddon Black first.
    expect(listedNames()).toEqual(["Mephiston Red", "Abaddon Black", "Vallejo White"]);
  });

  it("drops the brand headings when the box is unticked", () => {
    render(<PaintsManager />);
    openGroupMenu();
    fireEvent.click(screen.getByLabelText("Brand"));

    expect(within(ownedSection()).queryAllByRole("heading")).toHaveLength(0);
  });

  it("nests two axes, outermost first ticked", () => {
    // Brand is ticked by default, so Range is the second axis and nests inside.
    render(<PaintsManager />);
    openGroupMenu();
    fireEvent.click(screen.getByLabelText("Range"));

    const owned = ownedSection();
    expect(within(owned).getByRole("heading", { level: 2, name: /Citadel/ })).toBeTruthy();
    // Every fixture paint is in the "Base" range, so the inner headings are the
    // ranges within each brand.
    expect(within(owned).getAllByRole("heading", { level: 3 }).length).toBe(2);
  });

  it("stops at two axes rather than becoming a tree", () => {
    render(<PaintsManager />);
    openGroupMenu();
    fireEvent.click(screen.getByLabelText("Range"));

    expect((screen.getByLabelText("Type") as HTMLInputElement).disabled).toBe(true);
    // Ticked boxes stay live, so you can always untick to swap one out.
    expect((screen.getByLabelText("Brand") as HTMLInputElement).disabled).toBe(false);

    fireEvent.click(screen.getByLabelText("Brand"));
    expect((screen.getByLabelText("Type") as HTMLInputElement).disabled).toBe(false);
  });

  it("reorders the list when the sort is changed", () => {
    render(<PaintsManager />);
    fireEvent.change(screen.getByLabelText("Sort"), { target: { value: "name" } });
    // Back to A–Z within each brand group: Abaddon Black ahead of Mephiston Red,
    // the reverse of the hue order the page opens on.
    expect(listedNames()).toEqual(["Abaddon Black", "Mephiston Red", "Vallejo White"]);
  });

  it("keeps the display options when the filters are cleared", () => {
    // They say how to present the page, not which paints you want — the same
    // split browse makes between its facets and its sort.
    render(<PaintsManager />);
    openGroupMenu();
    fireEvent.click(screen.getByLabelText("Range"));
    fireEvent.change(screen.getByLabelText("Search your paints"), {
      target: { value: "abaddon" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Clear all" }));

    expect((screen.getByLabelText("Range") as HTMLInputElement).checked).toBe(true);
    expect(within(ownedSection()).getAllByRole("heading", { level: 3 }).length).toBeGreaterThan(0);
  });
});

describe("export", () => {
  it("offers a download of the whole collection", () => {
    entries = new Map([["citadel-abaddon-black", "owned"]]);
    render(<PaintsManager />);
    fireEvent.click(screen.getByRole("button", { name: "More actions" }));
    expect(screen.getByRole("button", { name: "Export file" })).toBeTruthy();
  });

  it("isn't offered with nothing to export, though importing still is", () => {
    render(<PaintsManager />);
    fireEvent.click(screen.getByRole("button", { name: "More actions" }));
    expect(screen.queryByRole("button", { name: "Export file" })).toBeNull();
    expect(screen.getByRole("button", { name: "Import file" })).toBeTruthy();
  });
});

describe("a failed load", () => {
  it("says so and offers a retry, rather than 'Loading…' for good", () => {
    // `ready` never turns true after a failure, so gating on it alone left the
    // page on its loading line indefinitely with nothing to press.
    phase = "failed";
    render(<PaintsManager />);
    expect(screen.queryByText("Loading your paints…")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(reload).toHaveBeenCalledTimes(1);
  });
});

describe("import", () => {
  const file = (paints: { id: string; status: PaintStatus }[]) => {
    const f = new File([JSON.stringify({ paints })], "my-paints.paintdex.json", {
      type: "application/json",
    });
    // jsdom's File has no `text()` in every version this suite runs on.
    Object.defineProperty(f, "text", { value: async () => JSON.stringify({ paints }) });
    return f;
  };

  const pick = async (f: File) => {
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    await act(async () => {
      fireEvent.change(input, { target: { files: [f] } });
    });
  };

  beforeEach(() => {
    entries = new Map([
      ["citadel-abaddon-black", "owned"],
      ["vallejo-white", "wishlist"],
    ]);
  });

  it("replaces by writing the file first, then removing only what it doesn't list", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    render(<PaintsManager />);
    await pick(file([{ id: "citadel-abaddon-black", status: "wishlist" }]));

    expect(importCollection).toHaveBeenCalledWith("user-1", [
      { paintId: "citadel-abaddon-black", status: "wishlist" },
    ]);
    expect(removePaints).toHaveBeenCalledWith("user-1", ["vallejo-white"]);
    expect(importCollection.mock.invocationCallOrder[0]).toBeLessThan(
      removePaints.mock.invocationCallOrder[0],
    );
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("keeps the existing collection when the write fails, and still re-reads it", async () => {
    // The old order emptied the collection first, so a dropped connection
    // between the two steps left the user with nothing.
    vi.spyOn(window, "confirm").mockReturnValue(true);
    importCollection.mockRejectedValue(new Error("network"));
    render(<PaintsManager />);
    await pick(file([{ id: "citadel-mephiston", status: "owned" }]));

    expect(removePaints).not.toHaveBeenCalled();
    // A partial write may still have landed, so the page shows the server's
    // copy rather than the one from before the import.
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("merges without removing anything when the prompt is cancelled", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(false);
    render(<PaintsManager />);
    await pick(file([{ id: "citadel-mephiston", status: "owned" }]));

    expect(importCollection).toHaveBeenCalledTimes(1);
    expect(removePaints).not.toHaveBeenCalled();
  });
});

describe("product codes", () => {
  it("shows the code, with the maker unless the headings already say it", () => {
    CATALOGUE.push(paint("vallejo-dbg", "Dark Blue Grey", "Vallejo", { code: "70.867" }));
    entries = new Map([["vallejo-dbg", "wishlist"], ["vallejo-white", "owned"]]);
    try {
      render(<PaintsManager />);
      expect(within(ownedSection()).getByText("Base")).toBeTruthy();
      showList("Wishlist");
      expect(within(wishlistSection()).getByText("70.867 · Base")).toBeTruthy();

      openGroupMenu();
      fireEvent.click(screen.getByLabelText("Brand"));
      expect(within(wishlistSection()).getByText("Vallejo 70.867 · Base")).toBeTruthy();
      showList("Owned");
      expect(within(ownedSection()).getByText("Vallejo · Base")).toBeTruthy();
    } finally {
      CATALOGUE.pop();
    }
  });
});
