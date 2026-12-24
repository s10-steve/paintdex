/**
 * A scheme at a glance: the strip of colour beside its name in a list.
 *
 * The first three elements are what people know a scheme by, so they take most
 * of the width; two more follow as an accent and the rest are left out. Drawing
 * every element made a long scheme a barcode, indistinguishable from the next.
 *
 * Pure: no React, no DOM.
 */
import { barModel, cssRatio, elementSize, rampGradient } from "./bars";
import type { SchemeElement } from "./types";

const LEADS = 3;
const MAX_ELEMENTS = 5;
/** The leads' share of the width, when there's anything after them. */
const LEAD_SHARE = 0.78;

export interface ThumbnailBar {
  id: string;
  /** Share of the thumbnail's width, 0..1. */
  share: number;
  /** The element's banded ramp, as a CSS background. */
  background: string;
}

export function thumbnailBars(elements: SchemeElement[]): ThumbnailBar[] {
  // One with no paints has no colour to show, and would spend a lead's place.
  const shown = elements.filter((e) => e.paints.length > 0).slice(0, MAX_ELEMENTS);
  const share = (from: number, to: number, of: number) => {
    const sizes = shown.slice(from, to).map((_, i) => elementSize(from + i));
    const total = sizes.reduce((a, b) => a + b, 0);
    return sizes.map((s) => cssRatio((s / total) * of));
  };
  const leads = shown.length > LEADS ? LEAD_SHARE : 1;
  const shares = [...share(0, LEADS, leads), ...share(LEADS, MAX_ELEMENTS, 1 - leads)];
  return shown.map((e, i) => ({
    id: e.id,
    share: shares[i],
    background: rampGradient(barModel(e.paints).segs, false),
  }));
}
