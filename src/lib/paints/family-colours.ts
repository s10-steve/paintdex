import type { ColourFamily } from "@/lib/color";

/**
 * A typical colour for each family: a label, not a catalogue paint. Real paints
 * picked for the job came out muddy, and a yellow that reads as olive is no use
 * as a button for yellow.
 */
export const FAMILY_COLOURS: Record<ColourFamily, string> = {
  red: "#c03a34",
  orange: "#d9772b",
  yellow: "#e2bd3b",
  green: "#4d8a49",
  cyan: "#3a9aa6",
  blue: "#3565b0",
  purple: "#7b55a8",
  pink: "#cf6f9c",
  brown: "#80563a",
  neutral: "#8a8a88",
};
