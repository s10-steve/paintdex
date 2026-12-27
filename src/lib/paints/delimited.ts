/**
 * Read a CSV, a TSV or a plain pasted list into rows of cells.
 *
 * Hand-rolled because the job is small and the awkward parts are ones a library
 * wouldn't decide for us: which separator a spreadsheet used (Excel writes
 * semicolons across most of Europe, and copying cells gives tabs), and what to
 * do with a stray quote mark in a list somebody typed.
 *
 * Pure: text in, rows out. `decodeText` is here too because getting from a
 * spreadsheet's bytes to text is the same problem.
 */

export interface DelimitedRow {
  /** 1-based line the row starts on, for pointing back at the file. */
  line: number;
  /** Trimmed. Never all empty: blank rows are dropped. */
  cells: string[];
}

const DELIMITERS = ["\t", ";", ","] as const;

/** The separator used most, counted outside quotes over the first few lines. */
function detectDelimiter(text: string): string {
  const counts = new Map<string, number>(DELIMITERS.map((d) => [d, 0]));
  let quoted = false;
  let lines = 0;
  for (const c of text) {
    if (c === '"') quoted = !quoted;
    else if (quoted) continue;
    else if (c === "\n" && ++lines >= 20) break;
    else if (counts.has(c)) counts.set(c, counts.get(c)! + 1);
  }
  let best: string = ",";
  for (const d of DELIMITERS) if (counts.get(d)! > counts.get(best)!) best = d;
  return best;
}

function split(text: string, delimiter: string, quoting: boolean) {
  const rows: DelimitedRow[] = [];
  let cells: string[] = [];
  let cell = "";
  let quoted = false;
  let line = 1;
  let start = 1;

  const endRow = () => {
    cells.push(cell.trim());
    if (cells.some(Boolean)) rows.push({ line: start, cells });
    cells = [];
    cell = "";
  };

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === "\n") line++;
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = false;
    } else if (quoting && c === '"' && cell.trim() === "") {
      // Only at the start of a cell: anywhere else it's part of the text.
      cell = "";
      quoted = true;
    } else if (c === delimiter) {
      cells.push(cell.trim());
      cell = "";
    } else if (c === "\n") {
      endRow();
      start = line;
    } else cell += c;
  }
  endRow();
  return { rows, unterminated: quoted };
}

export function parseDelimited(input: string): DelimitedRow[] {
  let text = input.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");

  // Excel's own way of naming the separator, on a line above the headings.
  const sep = /^"?sep=(.)"?\n/i.exec(text);
  // Blanked rather than cut, so line numbers still match the file.
  if (sep) text = text.slice(sep[0].length - 1);
  const delimiter = sep?.[1] ?? detectDelimiter(text);

  const { rows, unterminated } = split(text, delimiter, true);
  // A quote that never closes swallows the rest of the file into one cell, so
  // it wasn't a quote. Read it again as ordinary text.
  return unterminated ? split(text, delimiter, false).rows : rows;
}

/**
 * Decode a text file, whatever a spreadsheet saved it as.
 *
 * Excel's plain "CSV" is the Windows code page, not UTF-8, and `File.text()`
 * would turn its accents into replacement characters: "Hellgrün" stops matching.
 */
export function decodeText(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}
