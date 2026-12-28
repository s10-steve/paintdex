import {
  ciede2000,
  hueDelta,
  labToLch,
  NEUTRAL_CHROMA,
  type Lab,
} from "@/lib/color";
import type { PaintWithLab } from "./types";

/**
 * What a paint page can say about a colour in words: how a match differs, and
 * which of the brand's own paints shade and highlight it. Pure, and derived
 * from the hexes, so none of it is a maker's recommendation.
 */

/** Lab hue angles where each comparative takes over, in order round the circle. */
const HUE_WORDS: readonly (readonly [number, string])[] = [
  [0, "pinker"],
  [35, "redder"],
  [62, "more orange"],
  [95, "yellower"],
  [145, "greener"],
  [270, "bluer"],
  [312, "more purple"],
];

/** The colour a hue shift heads towards: the next one along by a clear margin. */
function hueWord(from: number, shift: number): string {
  const dir = Math.sign(shift);
  let best = "";
  let nearest = Infinity;
  for (const [angle, word] of HUE_WORDS) {
    const ahead = ((dir * (angle - from)) % 360 + 360) % 360;
    if (ahead > 12 && ahead < nearest) {
      nearest = ahead;
      best = word;
    }
  }
  return best;
}

/**
 * How `other` differs from `target`, as its one biggest difference: "slightly
 * lighter", "greener". Empty when nobody could see it.
 */
export function describeDifference(target: Lab, other: Lab): string {
  const distance = ciede2000(target, other);
  if (distance < 1) return "";
  const a = labToLch(target);
  const b = labToLch(other);
  // Scaled roughly as CIEDE2000 does, so the three compare fairly.
  const light = b.l - a.l;
  const chroma = (b.c - a.c) / (1 + 0.045 * a.c);
  const shift = hueDelta(a.h, b.h);
  const hue =
    a.c < NEUTRAL_CHROMA || b.c < NEUTRAL_CHROMA
      ? 0
      : (2 * Math.sqrt(a.c * b.c) * Math.sin((shift * Math.PI) / 360)) / (1 + 0.015 * a.c);
  const biggest = Math.max(Math.abs(light), Math.abs(chroma), Math.abs(hue));
  const word =
    biggest === Math.abs(light)
      ? light > 0 ? "lighter" : "darker"
      : biggest === Math.abs(chroma)
        ? chroma > 0 ? "more vivid" : "duller"
        : hueWord(a.h, shift);
  return distance < 5 ? `slightly ${word}` : word;
}

const isPlain = (p: PaintWithLab) => p.type === "opaque" && !p.metallic;

/** The closest paint of the same kind and format from another brand. */
export function closestElsewhere(target: PaintWithLab, catalogue: readonly PaintWithLab[]) {
  return nearest(
    catalogue.filter(
      (p) =>
        p.brand !== target.brand &&
        p.type === target.type &&
        p.format === target.format &&
        p.binder === target.binder &&
        !!p.metallic === !!target.metallic,
    ),
    (p) => ciede2000(target.lab, p.lab),
  );
}

function nearest(paints: PaintWithLab[], score: (p: PaintWithLab) => number, limit = Infinity) {
  let best: { paint: PaintWithLab; distance: number } | null = null;
  for (const paint of paints) {
    if (paint.discontinued) continue;
    const distance = score(paint);
    if (distance <= limit && distance < (best?.distance ?? Infinity)) best = { paint, distance };
  }
  return best;
}

/**
 * A paint a step darker and one a step lighter, from the same brand and format:
 * what you'd shade and highlight with. Either is null when nothing is close
 * enough, because a wrong suggestion is worse than none. Plain opaque colours
 * only, where the steps make sense.
 */
export function shadeAndHighlight(target: PaintWithLab, catalogue: readonly PaintWithLab[]) {
  const [l, a, b] = target.lab;
  const { c, h } = labToLch(target.lab);
  const step = (by: number) => {
    if (!isPlain(target)) return null;
    const aim: Lab = [l + by, a, b];
    return (
      nearest(
        catalogue.filter(
          (p) =>
            isPlain(p) &&
            p.brand === target.brand &&
            p.format === target.format &&
            p.binder === target.binder &&
            Math.sign(p.lab[0] - l) === Math.sign(by) &&
            Math.abs(p.lab[0] - l) > 5,
        ),
        // Hue counts extra: a highlight in a different colour looks like a mistake.
        (p) =>
          ciede2000(aim, p.lab) +
          (c < NEUTRAL_CHROMA ? 0 : Math.abs(hueDelta(h, labToLch(p.lab).h)) * 0.2),
        10,
      )?.paint ?? null
    );
  };
  return { shade: step(-11), highlight: step(11) };
}
