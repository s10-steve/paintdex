/**
 * Where a scheme's colours sit on a colour wheel.
 *
 * Two views of the same scheme: a dot per **element** (the average of its
 * paints, which is what the element reads as across a table) and a dot per
 * **paint** (which is where a small contrasting colour shows up: the average of
 * a brass with a turquoise patina is a grey-brown, and the turquoise is gone).
 *
 * Angle is the Lab hue, turned so red is at the top; distance from the centre is
 * chroma. The distance is **square-rooted**, because miniature paints are mostly
 * muted: on a linear scale nearly every scheme is a knot in the middle of an
 * empty wheel. It says "more saturated" and "less saturated", not how much.
 *
 * Pure: no React, no DOM.
 */
import { blendHexLab, hexToLab, labToHex, labToLch } from "@/lib/color";
import { barModel } from "./bars";
import { displayHex, mixTitle } from "./mix";
import type { SchemeElement, SchemePaint } from "./types";

/** Which dots the wheel shows. A view preference, never part of a scheme. */
export type WheelMode = "elements" | "paints";

/** Lab puts pinkish red at 0° and a true red nearer 30°; this puts red at the top. */
const TOP_HUE = 30;
/** Furthest a dot sits from the centre, as a percentage of the wheel's width. */
const MAX_RADIUS = 43;

const round = (n: number): number => Math.round(n * 100) / 100;

export interface WheelPoint {
  /** Percentages of the wheel's width and height, from the top left. */
  x: number;
  y: number;
}

export function wheelPoint(hex: string): WheelPoint {
  const { c, h } = labToLch(hexToLab(hex));
  const angle = ((h - TOP_HUE) * Math.PI) / 180;
  const r = Math.min(1, Math.sqrt(c / 100)) * MAX_RADIUS;
  return { x: round(50 + r * Math.sin(angle)), y: round(50 - r * Math.cos(angle)) };
}

/** The rim: the hues in the order `wheelPoint` places them. */
export const WHEEL_RING = `conic-gradient(${Array.from({ length: 37 }, (_, i) => {
  const hue = ((i * 10 + TOP_HUE) * Math.PI) / 180;
  return `${labToHex([66, 52 * Math.cos(hue), 52 * Math.sin(hue)])} ${i * 10}deg`;
}).join(", ")})`;

/**
 * The one colour an element reads as, or null with no paints.
 *
 * Weighted by each paint's share of the element's bar, so it is the average of
 * what the bar shows. Washes, glazes and weathering are left out, as they are
 * from the bar's height: they tint what's under them rather than cover it.
 */
export function elementAverage(paints: SchemePaint[]): string | null {
  if (!paints.length) return null;
  return blendHexLab(
    barModel(paints).segs.map((s) => ({ hex: displayHex(s.paint), weight: s.frac })),
  );
}

export interface ElementDot extends WheelPoint {
  elementId: string;
  hex: string;
  /** Diameter in px: larger-area elements first, like the bars' widths. */
  size: number;
}

const LARGEST_DOT = 36;
const SMALLEST_DOT = 14;

/** One dot per element that has paints. */
export function elementDots(elements: SchemeElement[]): ElementDot[] {
  return elements.flatMap((e, i) => {
    const hex = elementAverage(e.paints);
    if (!hex) return [];
    // Gentler than the bars' own taper: a dot's area falls with the square.
    const size = Math.max(SMALLEST_DOT, Math.round(LARGEST_DOT * Math.pow(0.8, i / 2)));
    return [{ elementId: e.id, hex, size, ...wheelPoint(hex) }];
  });
}

export interface PaintDot extends WheelPoint {
  /** Stable React key: the paint, not one use of it. */
  key: string;
  label: string;
  hex: string;
  /** Every layer that uses this paint, and the elements they're in. */
  paintIds: string[];
  elementIds: string[];
}

/**
 * One dot per distinct paint. A wash used on four elements is one colour in the
 * scheme, so it is one dot that belongs to all four. A mix is one dot, at the
 * blended colour.
 */
export function paintDots(elements: SchemeElement[]): PaintDot[] {
  const dots = new Map<string, PaintDot>();
  for (const element of elements) {
    for (const paint of element.paints) {
      const hex = displayHex(paint);
      const label = mixTitle(paint);
      const key = `${label}|${hex}`;
      const dot = dots.get(key) ?? {
        key,
        label,
        hex,
        paintIds: [],
        elementIds: [],
        ...wheelPoint(hex),
      };
      dot.paintIds.push(paint.id);
      if (!dot.elementIds.includes(element.id)) dot.elementIds.push(element.id);
      dots.set(key, dot);
    }
  }
  return [...dots.values()];
}
