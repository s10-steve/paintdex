import { describe, it, expect } from "vitest";
import { decodeText, parseDelimited } from "@/lib/paints/delimited";

const cells = (text: string) => parseDelimited(text).map((r) => r.cells);

describe("parseDelimited", () => {
  it("reads commas, semicolons and tabs", () => {
    const want = [["Name", "Brand"], ["Nuln Oil", "Citadel"]];
    expect(cells("Name,Brand\nNuln Oil,Citadel")).toEqual(want);
    expect(cells("Name;Brand\r\nNuln Oil;Citadel\r\n")).toEqual(want);
    expect(cells("Name\tBrand\rNuln Oil\tCitadel")).toEqual(want);
  });

  it("keeps separators, line breaks and doubled quotes inside quotes", () => {
    expect(cells('"Flat Black, RAL 9005",Mig\n"a ""b""\nc",d')).toEqual([
      ["Flat Black, RAL 9005", "Mig"],
      ['a "b"\nc', "d"],
    ]);
  });

  it("doesn't let a stray quote mark swallow the rest of the list", () => {
    expect(cells('"Nuln Oil, Citadel\nRed, Vallejo')).toHaveLength(2);
    expect(cells('Nuln 6" Oil\nRed')).toEqual([['Nuln 6" Oil'], ["Red"]]);
  });

  it("drops blank rows but keeps the file's own line numbers", () => {
    expect(parseDelimited("a\n\n , \nb").map((r) => r.line)).toEqual([1, 4]);
    expect(parseDelimited('"a\nb",c\nd,e').map((r) => r.line)).toEqual([1, 3]);
  });

  it("ignores a byte order mark and honours Excel's sep= line", () => {
    expect(cells("\uFEFFName,Brand")).toEqual([["Name", "Brand"]]);
    expect(parseDelimited("sep=;\na, b;c")).toEqual([{ line: 2, cells: ["a, b", "c"] }]);
  });
});

describe("decodeText", () => {
  it("reads UTF-8, UTF-16 and the Windows code page Excel saves a CSV in", () => {
    expect(decodeText(new TextEncoder().encode("Hellgrün"))).toBe("Hellgrün");
    expect(decodeText(new Uint8Array([0xff, 0xfe, 0xfc, 0]))).toBe("ü");
    expect(decodeText(new Uint8Array([0x67, 0x72, 0xfc, 0x6e]))).toBe("grün");
  });
});
