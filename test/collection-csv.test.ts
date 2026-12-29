import { describe, it, expect } from "vitest";
import {
  LIST_TEMPLATE,
  matchPaintList,
  planImport,
  readPaintList,
  type RowMatch,
} from "@/lib/paints/collection-csv";
import { getAllPaints } from "@/lib/paints/load";
import type { BrowsePaint } from "@/lib/paints/types";

const bp = (
  id: string,
  name: string,
  brand: string,
  range: string,
  extra: Partial<BrowsePaint> = {},
): BrowsePaint =>
  ({
    id, name, brand, range, type: "opaque", format: "brush", binder: "acrylic",
    hex: "#123456", discontinued: false, family: "blue", l: 40, ...extra,
  }) as BrowsePaint;

const CATALOGUE = [
  bp("nuln", "Nuln Oil", "Warhammer", "Shade"),
  bp("abaddon", "Abaddon Black", "Warhammer", "Base"),
  bp("abaddon-spray", "Abaddon Black", "Warhammer", "Spray", { format: "spray" }),
  bp("mc-black", "Black", "Vallejo", "Model Color", { code: "70.950" }),
  bp("gc-black", "Black", "Vallejo", "Game Color", { code: "72.051" }),
  bp("mc-red", "Flat Red", "Vallejo", "Model Color", { code: "70.957" }),
  bp("mc-grey", "Dark Blue Grey", "Vallejo", "Model Color", { code: "70.904" }),
  bp("ak-green", "Hellgrün", "AK Interactive", "Real Colors", { code: "RC055" }),
  bp("liq", "Mars Black", "Liquitex", "Heavy Body", { code: "276" }),
  bp("ral", "Flat Black, RAL 9005", "AK Interactive", "Real Colors", { code: "RC804", oldCode: "RC001" }),
];

const read = (text: string) => readPaintList(text, CATALOGUE);
const match = (text: string) => matchPaintList(read(text).rows, CATALOGUE);
/** "nuln", "?a|b" for a choice with its guess starred, or "-reason". */
const show = (m: RowMatch) =>
  m.kind === "matched"
    ? m.paint.id
    : m.kind === "missing"
      ? `-${m.reason}`
      : `?${m.options.map((p) => p.id + (p === m.guess ? "*" : "")).join("|")}`;
const ids = (text: string) => match(text).map(show);

describe("columns", () => {
  it("reads headings in any order, under their common names", () => {
    expect(ids("Manufacturer,Notes,Paint Name\nCitadel,love it,Nuln Oil")).toEqual(["nuln"]);
  });

  it("finds the headings under a title", () => {
    expect(ids("My paints\n\nName,Brand\nNuln Oil,Citadel")).toEqual(["nuln"]);
  });

  it("tells unheaded cells apart by what's in them", () => {
    expect(ids("Nuln Oil,Citadel\nWarhammer,Nuln Oil\n2,Black,70.950,Vallejo")).toEqual([
      "nuln", "nuln", "mc-black",
    ]);
  });

  it("takes a list column, and says nothing when the file doesn't", () => {
    const { rows } = read("Name,Brand,Status\nNuln Oil,GW,Wishlist\nBlack,GW,Owned\nRed,GW,");
    expect(rows.map((r) => r.status)).toEqual(["wishlist", "owned", null]);
  });

  it("leaves out what a checklist says you don't have", () => {
    const list = read("Name,Brand,Owned,Wishlist\nA,GW,x,\nB,GW,,\nC,GW,no,yes\nD,GW,✓,\nE,GW,0,");
    expect(list.rows.map((r) => [r.name, r.status])).toEqual([
      ["A", "owned"], ["C", "wishlist"], ["D", "owned"],
    ]);
    expect(list.notOwned).toBe(2);
    expect(read("Name,Qty\nA,0\nB,2\nC,").rows.map((r) => r.name)).toEqual(["B", "C"]);
  });
});

describe("the template", () => {
  it("skips its examples and reads what's added under them", () => {
    expect(read(LIST_TEMPLATE).rows).toEqual([]);
    const { rows } = read(`${LIST_TEMPLATE}Nuln Oil,Citadel,Shade,,wishlist\r\n`);
    expect(rows.map((r) => [r.name, r.status])).toEqual([["Nuln Oil", "wishlist"]]);
  });

  it("has examples that would match, so copying one works", () => {
    expect(ids(LIST_TEMPLATE.replaceAll("Example: ", ""))).toEqual(["nuln", "mc-black"]);
  });
});

describe("matching", () => {
  it("knows Pro Acryl by its maker's name", () => {
    const catalogue = [bp("jade", "Jade", "Pro Acryl", "Standard Colors", { code: "021" })];
    for (const brand of ["Monument Hobbies", "Monument", "ProAcryl", "Pro Acryl"]) {
      const { rows } = readPaintList(`Name,Brand\nJade,${brand}`, catalogue);
      expect(matchPaintList(rows, catalogue).map(show)).toEqual(["jade"]);
    }
  });

  it("sees past case, accents, punctuation, American spelling and nicknames", () => {
    expect(ids("Name,Brand\nNULN-OIL,games workshop\nhellgrun,AK\nDark Blue Gray,vallejo")).toEqual([
      "nuln", "ak-green", "mc-grey",
    ]);
  });

  it("uses the range, in its own column or run into the maker", () => {
    expect(ids("Name,Brand,Range\nBlack,Vallejo,Game Color\nBlack,Vallejo Model Color,")).toEqual([
      "gc-black", "mc-black",
    ]);
  });

  it("knows a maker with more after it", () => {
    expect(ids("Name,Brand\nFlat Red,Vallejo Acrylics\nBlack,Vallejo Game")).toEqual([
      "mc-red", "gc-black",
    ]);
  });

  it("matches by code, including one a spreadsheet took the zero off", () => {
    expect(ids("Code,Brand\n70.950,Vallejo\n70.95,Vallejo\n70950,Vallejo\nrc 055,")).toEqual([
      "mc-black", "mc-black", "mc-black", "ak-green",
    ]);
    expect(ids('Code;Brand\n"70,95";Vallejo')).toEqual(["mc-black"]);
  });

  it("only trusts a short bare number once it knows the maker", () => {
    expect(ids("Code,Brand\n276,Liquitex\n276,")).toEqual(["liq", "-paint"]);
  });

  it("asks when several paints fit, guessing only when one stands out", () => {
    expect(ids("Name,Brand\nBlack,Vallejo\nAbaddon Black,Citadel")).toEqual([
      "?mc-black|gc-black", "?abaddon*|abaddon-spray",
    ]);
  });

  it("asks when the code and the name disagree", () => {
    expect(ids("Name,Brand,Code\nFlat Red,Vallejo,70.950")).toEqual(["?mc-black|mc-red"]);
    expect(ids("Name,Brand,Code\nCarmine,Vallejo,70.957")).toEqual(["?mc-red*"]);
  });

  it("asks when the paint isn't in the range they named", () => {
    expect(ids("Name,Brand,Range\nFlat Red,Vallejo,Game Color")).toEqual(["?mc-red"]);
    // Not a range at all, so it says nothing against the match.
    expect(ids("Name,Brand,Type\nFlat Red,Vallejo,acrylic")).toEqual(["mc-red"]);
  });

  it("suggests, but never picks, a near spelling", () => {
    expect(ids("Name,Brand\nNuln Oill,Citadel\nBlak,Vallejo")).toEqual(["?nuln", "-paint"]);
  });

  it("never borrows another maker's paint for a maker we don't have", () => {
    expect(ids("Name,Brand\nBlack,Reaper")).toEqual(["-brand"]);
    expect(ids("Black, Reaper")).toEqual(["-brand"]);
  });

  it("takes a typed line apart", () => {
    expect(
      ids(
        "Vallejo 70.950 Black\n- Nuln Oil (Citadel)\n2x Nuln Oil - GW\n1. Citadel Shade Nuln Oil (24ml)\n70.957\nVallejo Game Color 72.051 Black\nVallejo Game Black",
      ),
    ).toEqual(["mc-black", "nuln", "nuln", "nuln", "mc-red", "gc-black", "gc-black"]);
  });

  it("asks about a name with no maker, even when only one paint has it", () => {
    expect(ids("Nuln Oil")).toEqual(["?nuln*"]);
  });
});

describe("planImport", () => {
  const [nuln, abaddon] = CATALOGUE;
  const row = (paint: BrowsePaint | null, status: "owned" | "wishlist" | null = null) => ({
    paint, status,
  });

  it("uses the fallback list, once per paint, and skips what was left out", () => {
    expect(planImport([row(nuln), row(nuln), row(null)], "wishlist", new Map()).entries).toEqual([
      { paintId: "nuln", status: "wishlist" },
    ]);
  });

  it("never moves an owned paint to the wishlist", () => {
    const plan = planImport([row(nuln), row(abaddon)], "wishlist", new Map([["nuln", "owned"]]));
    expect(plan.entries.map((e) => e.paintId)).toEqual(["abaddon"]);
    expect(plan.already).toBe(1);
    expect(planImport([row(nuln, "owned"), row(nuln, "wishlist")], "owned", new Map()).entries)
      .toEqual([{ paintId: "nuln", status: "owned" }]);
  });

  it("moves a wishlisted paint you now own", () => {
    expect(planImport([row(nuln)], "owned", new Map([["nuln", "wishlist"]])).entries).toHaveLength(1);
  });
});

describe("the real catalogue", () => {
  const paints = getAllPaints() as unknown as BrowsePaint[];
  const csv = (columns: (p: BrowsePaint) => string[], heading: string) =>
    [heading, ...paints.map((p) => columns(p).map((c) => `"${c}"`).join(","))].join("\n");

  it("never matches a paint to a different one", () => {
    const text = csv((p) => [p.name, p.brand, p.range, p.code ?? ""], "Name,Brand,Range,Code");
    const matches = matchPaintList(readPaintList(text, paints).rows, paints);
    const wrong = matches.filter((m, i) =>
      m.kind === "matched"
        ? m.paint !== paints[i]
        : m.kind === "missing" || !m.options.includes(paints[i]),
    );
    expect(wrong.map((m) => m.row.text)).toEqual([]);
    expect(matches.filter((m) => m.kind === "check").length).toBeLessThan(40);
  });

  it.each([
    ["name and maker", (p: BrowsePaint) => [p.name, p.brand], "Name,Brand"],
    ["one phrase", (p: BrowsePaint) => [`${p.brand} ${p.code ?? ""} ${p.name}`], "Name"],
    ["one phrase, maker last", (p: BrowsePaint) => [`${p.name} - ${p.brand}`], "Name"],
  ])("never picks the wrong paint from %s", (_, columns, heading) => {
    const text = csv(columns, heading);
    const matches = matchPaintList(readPaintList(text, paints).rows, paints);
    const lost = matches.filter((m, i) =>
      m.kind === "matched"
        ? m.paint !== paints[i]
        : m.kind === "missing" || !m.options.includes(paints[i]),
    );
    expect(lost.map((m) => m.row.text)).toEqual([]);
  });
});
