/** Getting a paint list off disk: which files are one, and their text. */
import { decodeText } from "./delimited";

export const LIST_ACCEPT = "text/csv,text/plain,text/tab-separated-values,.csv,.tsv,.txt";

/** Ten thousand rows of paints is well under this. */
const MAX_BYTES = 5_000_000;

/** Our own JSON export, which goes back in whole rather than being matched. */
export const isBackupFile = (file: File) =>
  file.type === "application/json" || /\.json$/i.test(file.name);

/** Throws messages written for the user. */
export async function readListFile(file: File): Promise<string> {
  if (file.size > MAX_BYTES) throw new Error("That file is too big to be a list of paints.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  // "PK": a zip, which is what .xlsx, .ods and .numbers files are.
  if (bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 3) {
    throw new Error("That's a spreadsheet file. Save or export it as CSV, then import that.");
  }
  const text = decodeText(bytes);
  if (!text.trim()) throw new Error("That file is empty.");
  return text;
}
