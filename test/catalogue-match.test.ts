/**
 * Recovering a catalogue id from a scheme paint.
 *
 * This exists because a `SchemePaint` carries no catalogue id — it is stripped
 * on export, regenerated on import, and discarded when a paint is added — so the
 * visualiser's collection toggle has to match on name and maker instead.
 *
 * The cases that matter are the ones where it must return `null` rather than
 * guess: a custom colour, an unloaded catalogue, and a paint whose name has
 * moved on. All three render no button, which is the safe failure — a missing
 * control, never one wired to the wrong paint.
 */
import { describe, it, expect } from "vitest";
import { cataloguePaintId, paintCode } from "@/lib/paints/catalogue-match";
import { getAllPaints } from "@/lib/paints/load";
import type { BrowsePaint } from "@/lib/paints/types";

const paint = (
  id: string,
  name: string,
  brand: string,
  range: string,
  extra: Partial<BrowsePaint> = {},
): BrowsePaint =>
  ({
    id,
    name,
    brand,
    range,
    type: "base",
    hex: "#123456",
    discontinued: false,
    family: "blue",
    l: 40,
    ...extra,
  }) as BrowsePaint;

const CATALOGUE: BrowsePaint[] = [
  paint("citadel-abaddon-black", "Abaddon Black", "Citadel", "Base"),
  paint("citadel-mephiston-red", "Mephiston Red", "Citadel", "Base"),
  // The same name under two makers, and the same name under two ranges.
  paint("vallejo-white-air", "White", "Vallejo", "Model Air"),
  paint("vallejo-white-color", "White", "Vallejo", "Model Color"),
  paint("ap-white", "White", "Army Painter", "Warpaints"),
  // A paint sold across several lines: `range` is the primary, `ranges` the rest.
  paint("citadel-lahmian-medium", "Lahmian Medium", "Citadel", "Technical", {
    ranges: ["Technical", "Shade"],
  }),
];

const query = (name: string, brand: string, range: string, custom?: boolean) => ({
  name,
  brand,
  range,
  ...(custom ? { custom: true } : {}),
});

describe("cataloguePaintId", () => {
  it("matches on brand, range and name", () => {
    expect(cataloguePaintId(query("Abaddon Black", "Citadel", "Base"), CATALOGUE)).toBe(
      "citadel-abaddon-black",
    );
  });

  it("is case- and whitespace-insensitive", () => {
    expect(cataloguePaintId(query("  abaddon black ", "citadel", "BASE"), CATALOGUE)).toBe(
      "citadel-abaddon-black",
    );
  });

  it("keeps two ranges of the same name apart", () => {
    // The whole reason the narrow key leads: "White" is three different paints.
    expect(cataloguePaintId(query("White", "Vallejo", "Model Air"), CATALOGUE)).toBe(
      "vallejo-white-air",
    );
    expect(cataloguePaintId(query("White", "Vallejo", "Model Color"), CATALOGUE)).toBe(
      "vallejo-white-color",
    );
    expect(cataloguePaintId(query("White", "Army Painter", "Warpaints"), CATALOGUE)).toBe(
      "ap-white",
    );
  });

  it("falls back to brand and name when the range has changed", () => {
    // A scheme saved before a range was renamed still resolves, to one of the
    // paints of that name — same colour either way.
    expect(cataloguePaintId(query("Mephiston Red", "Citadel", "Layer"), CATALOGUE)).toBe(
      "citadel-mephiston-red",
    );
  });

  it("matches a secondary range from `ranges`", () => {
    // `range` is only the primary line; a scheme may have recorded another.
    expect(cataloguePaintId(query("Lahmian Medium", "Citadel", "Shade"), CATALOGUE)).toBe(
      "citadel-lahmian-medium",
    );
  });

  it("does not cross brands on the fallback", () => {
    expect(cataloguePaintId(query("White", "Nonexistent Brand", "Anything"), CATALOGUE)).toBeNull();
  });

  describe("returns null rather than guessing", () => {
    it("for a hand-entered custom colour", () => {
      expect(cataloguePaintId(query("My mix", "custom", "custom", true), CATALOGUE)).toBeNull();
    });

    it("for a paint the catalogue no longer has", () => {
      expect(cataloguePaintId(query("Gone In 2011", "Citadel", "Base"), CATALOGUE)).toBeNull();
    });

    it("while the catalogue is still loading", () => {
      expect(cataloguePaintId(query("Abaddon Black", "Citadel", "Base"), null)).toBeNull();
      expect(cataloguePaintId(query("Abaddon Black", "Citadel", "Base"), [])).toBeNull();
    });

    it("for an empty name or brand", () => {
      expect(cataloguePaintId(query("", "Citadel", "Base"), CATALOGUE)).toBeNull();
      expect(cataloguePaintId(query("Abaddon Black", "", "Base"), CATALOGUE)).toBeNull();
    });
  });

  it("still finds a paint saved under its former brand name", () => {
    // Schemes saved before Citadel became Warhammer still say "Citadel", and
    // their documents are deliberately not rewritten (see `brand-aliases.ts`).
    const renamed = [paint("citadel-abaddon-black", "Abaddon Black", "Warhammer", "Base")];
    expect(cataloguePaintId(query("Abaddon Black", "Citadel", "Base"), renamed)).toBe(
      "citadel-abaddon-black",
    );
    expect(cataloguePaintId(query("Abaddon Black", "Citadel", "Shade"), renamed)).toBe(
      "citadel-abaddon-black",
    );
  });

  it("never rejects a match over its hex", () => {
    // Catalogue hexes are best-effort and do get corrected, so a scheme saved
    // with the old value must still resolve.
    const stale = { ...query("Abaddon Black", "Citadel", "Base"), hex: "#FF0000" };
    expect(cataloguePaintId(stale, CATALOGUE)).toBe("citadel-abaddon-black");
  });

  describe("tells two paints of one name in one range apart by colour", () => {
    // Real: Vallejo Model Color sells two paints called "Dark Blue Grey", and
    // wishlisting 70.867 from a scheme put 70.904 on the list.
    const pale = paint("vallejo-dbg-904", "Dark Blue Grey", "Vallejo", "Model Color", {
      hex: "#6D8589",
    });
    const dark = paint("vallejo-dbg-867", "Dark Blue Grey", "Vallejo", "Model Color", {
      hex: "#424345",
    });
    const pair = [pale, dark];
    const find = (hex: string | undefined, range = "Model Color") =>
      cataloguePaintId({ ...query("Dark Blue Grey", "Vallejo", range), hex }, pair);

    it("whichever comes first in the catalogue", () => {
      expect(find("#424345")).toBe(dark.id);
      expect(find("#6D8589")).toBe(pale.id);
    });

    it("after a hex correction, by nearest rather than equal", () => {
      expect(find("#3E4043")).toBe(dark.id);
    });

    it("on the brand-and-name fallback too", () => {
      expect(find("#424345", "Renamed Range")).toBe(dark.id);
    });

    it("and still answers when there's no usable hex", () => {
      expect(find(undefined)).toBe(pale.id);
      expect(find("nonsense")).toBe(pale.id);
    });
  });

  describe("by the maker's code", () => {
    const pale = paint("v-904", "Dark Blue Grey", "Vallejo", "Model Color", {
      hex: "#6D8589",
      code: "70.904",
    });
    const dark = paint("v-867", "Dark Blue Grey", "Vallejo", "Model Color", {
      hex: "#424345",
      code: "70.867",
    });
    const all = [pale, dark];
    const saved = { ...query("Dark Blue Grey", "Vallejo", "Model Color"), code: "70.867" };

    it("beats a colour that points at the other paint of that name", () => {
      expect(cataloguePaintId({ ...saved, hex: "#6D8589" }, all)).toBe(dark.id);
    });

    it("survives a rename, even when another paint now has the old name", () => {
      const renamed = [pale, { ...dark, name: "Anthracite Blue", range: "New Range" }];
      expect(cataloguePaintId({ ...saved, hex: "#424345" }, renamed)).toBe(dark.id);
    });

    it("doesn't cross brands", () => {
      const other = [paint("ak-1", "Something Else", "AK Interactive", "Acrylics", { code: "70.867" })];
      expect(cataloguePaintId(saved, other)).toBeNull();
    });

    it("still finds a paint by the code it had before a renumbering", () => {
      const moved = paint("ak-black", "Flat Black", "AK Interactive", "Real Colors", { code: "RC804", oldCode: "RC001" });
      const q = { ...query("Flat Black 10ml", "AK Interactive", "Real Colors"), code: "RC001" };
      expect(cataloguePaintId(q, [moved])).toBe("ak-black");
      expect(paintCode(q, [moved])).toBe("RC804");
    });

    it("falls back to the name when the code is unknown", () => {
      expect(cataloguePaintId({ ...saved, code: "99.999", hex: "#424345" }, all)).toBe(dark.id);
    });

    it("prefers the paint of that name and colour when its code has moved", () => {
      // WP1405 is on both today. Once one is corrected, a scheme that saved the
      // old code must not resolve to the paint that kept it.
      const corrected = [
        paint("ap-brown", "Basilisk Brown", "Army Painter", "Warpaints", {
          hex: "#CF8100",
          code: "WP1405",
        }),
        paint("ap-beige", "Brainmatter Beige", "Army Painter", "Warpaints", {
          hex: "#F1F2E2",
          code: "WP9999",
        }),
      ];
      const q = {
        ...query("Brainmatter Beige", "Army Painter", "Warpaints"),
        code: "WP1405",
        hex: "#F1F2E2",
      };
      expect(cataloguePaintId(q, corrected)).toBe("ap-beige");
      // With no colour to go on, the code is still the better evidence.
      expect(cataloguePaintId({ ...q, hex: undefined }, corrected)).toBe("ap-brown");
    });

    it("lets the range decide when two paints share a code and a name", () => {
      const pair = [
        paint("lq-hb", "Titanium White", "Liquitex", "Heavy Body", { code: "432", hex: "#FFFFFF" }),
        paint("lq-ink", "Titanium White", "Liquitex", "Acrylic Ink", { code: "432", hex: "#F0F0EE" }),
      ];
      // The ink's own colour, but saved from Heavy Body before a hex correction.
      const q = { ...query("Titanium White", "Liquitex", "Heavy Body"), code: "432", hex: "#F0F0EE" };
      expect(cataloguePaintId(q, pair)).toBe("lq-hb");
    });

    it("lets the name decide when two paints carry one code", () => {
      const shared = [
        paint("ap-brown", "Basilisk Brown", "Army Painter", "Warpaints", { code: "WP1405" }),
        paint("ap-beige", "Brainmatter Beige", "Army Painter", "Warpaints", { code: "WP1405" }),
      ];
      const q = { ...query("Brainmatter Beige", "Army Painter", "Warpaints"), code: "WP1405" };
      expect(cataloguePaintId(q, shared)).toBe("ap-beige");
    });
  });

  it("resolves every real catalogue paint to itself, with and without its code", () => {
    // The drift guard: two records sharing brand, range, name *and* colour
    // would be indistinguishable to a scheme, and one could never be wishlisted.
    const all = getAllPaints() as unknown as BrowsePaint[];
    const wrong = all
      .filter((p) => {
        const { name, brand, range, hex } = p;
        const saved = { name, brand, range, hex };
        const coded = { ...saved, ...(p.code ? { code: p.code } : {}) };
        return cataloguePaintId(saved, all) !== p.id || cataloguePaintId(coded, all) !== p.id;
      })
      .map((p) => p.id);
    expect(wrong).toEqual([]);
  });

  it("keeps separate arrays separate", () => {
    // The index is memoized at module scope on the array's identity, so a second
    // catalogue must not answer from the first one's map.
    const other = [paint("other-black", "Abaddon Black", "Citadel", "Base")];
    expect(cataloguePaintId(query("Abaddon Black", "Citadel", "Base"), CATALOGUE)).toBe(
      "citadel-abaddon-black",
    );
    expect(cataloguePaintId(query("Abaddon Black", "Citadel", "Base"), other)).toBe("other-black");
    expect(cataloguePaintId(query("Abaddon Black", "Citadel", "Base"), CATALOGUE)).toBe(
      "citadel-abaddon-black",
    );
  });
});
