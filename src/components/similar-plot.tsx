"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { matchLabel } from "@/lib/paints/filter";
import {
  CHROMA_ENDS,
  LIGHTNESS_ENDS,
  axisUnit,
  describePoint,
  layoutScatter,
  TARGET_RING,
  type ScatterAxis,
  type ScatterCandidate,
  type ScatterLayout,
} from "@/lib/paints/scatter";
import { useElementWidth } from "@/hooks/use-element-width";
import { MatchCard } from "./match-card";
import { Segmented } from "./scheme/segmented";

interface SimilarPlotProps {
  /**
   * Query string carrying the panel's filters, so they survive clicking a mark.
   * Built by `similarLinkQuery`; `""` when nothing is filtered.
   */
  linkQuery: string;
  targetName: string;
  targetHex: string;
  targetLab: readonly [number, number, number];
  candidates: ScatterCandidate[];
  axis: ScatterAxis;
  onAxisChange: (axis: ScatterAxis) => void;
  /** True when the reference paint is too neutral for its hue angle to mean much. */
  targetIsNeutral: boolean;
}

/**
 * Plot geometry for a measured container width.
 *
 * `markR` is 12 everywhere, so every mark is a 24px target and the packer's
 * `minSep` of `2r + 1 = 25px` guarantees 24px of centre spacing — WCAG 2.5.8 met
 * on pointer and touch alike, without leaning on the "equivalent control"
 * exception the List view would otherwise provide. It costs nothing: the
 * area-based cap still allows ~140–170 marks at real desktop widths, comfortably
 * above `MAX_POINTS`, so no mark is dropped for the extra size.
 *
 * Never wider than what was measured. A floor here would overflow a narrow
 * container — the plot is `overflow-visible`, so nothing would clip it back into
 * place and the page would scroll sideways instead.
 */
const sizeFor = (measured: number) => {
  const width = Math.min(720, measured);
  const narrow = width < 480;
  return {
    width,
    height: narrow ? 380 : 440,
    markR: 12,
    gutterLeft: narrow ? 34 : 44,
    gutterRight: 12,
    gutterTop: 12,
    gutterBottom: narrow ? 52 : 44,
  };
};

/**
 * The y-axis label column's width and its gap to the plot.
 *
 * Real numbers rather than Tailwind classes because the x-axis caption has to
 * indent by exactly their sum to line up with the plot. Hand-summing them into
 * an `ml-[26px]` made changing either class silently misalign the caption — the
 * same trap `layout.inset` and `PosterLayout.rowHeight` exist to avoid.
 */
const Y_LABEL_W = 20;
const Y_LABEL_GAP = 6;

const VERTICAL = "rotate-180 [writing-mode:vertical-rl]";

/** Doubles as the x-axis's label, so it reads as one and sits where one goes. */
const AXES = [
  { value: "hue", label: "Hue shift" },
  { value: "chroma", label: "Saturation" },
] as const;

const fmtSigned = (n: number, unit: string) =>
  `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(Math.round(n))}${unit}`;

export function SimilarPlot({
  linkQuery,
  targetName,
  targetHex,
  targetLab,
  candidates,
  axis,
  onAxisChange,
  targetIsNeutral,
}: SimilarPlotProps) {
  const [boxRef, measured] = useElementWidth<HTMLDivElement>();
  // Roving tabindex: one tab stop for the whole plot, arrows move between marks.
  const [active, setActive] = useState(0);
  const [hovered, setHovered] = useState<number | null>(null);
  const markRefs = useRef<(HTMLAnchorElement | null)[]>([]);

  const size = useMemo(() => sizeFor(measured), [measured]);

  const layout = useMemo<ScatterLayout | null>(
    () =>
      measured > 0
        ? layoutScatter({ lab: targetLab }, candidates, { size, axis })
        : null,
    [measured, targetLab, candidates, size, axis],
  );

  // Memoized so the empty-array fallback doesn't get a fresh identity each render
  // and invalidate the axis-extreme memo below.
  const points = useMemo(() => layout?.points ?? [], [layout]);
  const activeIndex = Math.min(active, Math.max(0, points.length - 1));
  const shown = hovered ?? activeIndex;
  const detail = points[shown];

  const focusMark = useCallback((i: number) => {
    setActive(i);
    markRefs.current[i]?.focus();
  }, []);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!points.length) return;
    // Both axis pairs step through the ΔE ranking rather than moving spatially:
    // "next closest match" is the useful traversal, and it needs no spatial
    // reasoning from someone who can't see the plot.
    let next: number | null = null;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = activeIndex + 1;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = activeIndex - 1;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = points.length - 1;
    if (next === null) return;
    e.preventDefault();
    focusMark(Math.min(points.length - 1, Math.max(0, next)));
  };

  // Which ends of the axes have anything in them, for the words beside them.
  // Read from the candidates, never the domain: `fitAroundZero` pads both ends to
  // a floor, so a padded bound can describe a range nothing is in. Three slightly
  // more saturated paints give `x.min = -2.5` with nothing muted anywhere.
  const ends = useMemo(
    () => ({
      darker: points.some((p) => p.dl < 0),
      lighter: points.some((p) => p.dl > 0),
      muted: points.some((p) => p.ax < 0),
      vivid: points.some((p) => p.ax > 0),
    }),
    [points],
  );

  const unit = axisUnit(axis);

  return (
    <div>
      {targetIsNeutral && axis === "hue" ? (
        <p className="mb-3 rounded-lg border border-dashed border-border px-3 py-2 text-xs text-muted-foreground">
          This paint is close to neutral, so hue shift says little about it.
          Saturation is the better axis.
        </p>
      ) : null}

      {/* Capped at the plot's widest (720) plus its label strip, or the strip
          drifts away from a plot centred in a wider column. */}
      <figure className="m-0 max-w-[746px]">
        {/* The y-axis label is a sibling of the measured box, never a wrapper:
            `boxRef` must keep measuring the plot column alone, or `sizeFor`
            would size the plot to a width that includes this strip and the
            `overflow-visible` plot would push the page into sideways scroll. */}
        <div className="flex items-stretch" style={{ gap: Y_LABEL_GAP }}>
          <div
            className="flex flex-none flex-col items-center justify-between py-1 text-xs text-muted-foreground"
            style={{ width: Y_LABEL_W }}
          >
            <span className={VERTICAL}>{ends.lighter ? LIGHTNESS_ENDS[1] : ""}</span>
            <span className={`${VERTICAL} font-medium text-foreground`}>Lightness</span>
            <span className={VERTICAL}>{ends.darker ? LIGHTNESS_ENDS[0] : ""}</span>
          </div>
          <div ref={boxRef} className="relative min-w-0 flex-1">
            {layout ? (
              <div
                className="relative mx-auto"
                style={{ width: layout.width, height: layout.height }}
              >
                {/* Chrome only: frame, gridlines, ticks, tethers. The marks are real
                    HTML anchors in the overlay below, so this carries no semantics. */}
                <svg
                  width={layout.width}
                  height={layout.height}
                  aria-hidden="true"
                  className="absolute inset-0 overflow-visible"
                >
                  <rect
                    x={layout.plot.x}
                    y={layout.plot.y}
                    width={layout.plot.width}
                    height={layout.plot.height}
                    rx={8}
                    className="fill-card stroke-border"
                  />

                  {layout.x.ticks.map((t) => {
                    const x =
                      layout.plot.x +
                      layout.inset +
                      ((t - layout.x.min) / (layout.x.max - layout.x.min || 1)) *
                        (layout.plot.width - 2 * layout.inset);
                    return (
                      <g key={`x${t}`}>
                        <line
                          x1={x}
                          x2={x}
                          y1={layout.plot.y}
                          y2={layout.plot.y + layout.plot.height}
                          className="stroke-border"
                          strokeDasharray={t === 0 ? undefined : "2 4"}
                          strokeOpacity={t === 0 ? 0.9 : 0.5}
                        />
                        <text
                          x={x}
                          y={layout.plot.y + layout.plot.height + 14}
                          textAnchor="middle"
                          className="fill-[var(--muted-foreground)] text-[10px]"
                        >
                          {fmtSigned(t, unit)}
                        </text>
                      </g>
                    );
                  })}

                  {layout.y.ticks.map((t) => {
                    const y =
                      layout.plot.y +
                      layout.inset +
                      (1 -
                        (t - layout.y.min) / (layout.y.max - layout.y.min || 1)) *
                        (layout.plot.height - 2 * layout.inset);
                    return (
                      <g key={`y${t}`}>
                        <line
                          x1={layout.plot.x}
                          x2={layout.plot.x + layout.plot.width}
                          y1={y}
                          y2={y}
                          className="stroke-border"
                          strokeDasharray={t === 0 ? undefined : "2 4"}
                          strokeOpacity={t === 0 ? 0.9 : 0.5}
                        />
                        <text
                          x={layout.plot.x - 6}
                          y={y + 3}
                          textAnchor="end"
                          className="fill-[var(--muted-foreground)] text-[10px]"
                        >
                          {fmtSigned(t, "")}
                        </text>
                      </g>
                    );
                  })}

                  {/* Tethers for marks the packer had to nudge, so a displaced
                      swatch still points at where it really belongs. */}
                  {points.map((p) =>
                    p.displaced ? (
                      <line
                        key={`t${p.id}`}
                        x1={p.trueX}
                        y1={p.trueY}
                        x2={p.x}
                        y2={p.y}
                        className="stroke-border"
                        strokeOpacity={0.7}
                      />
                    ) : null,
                  )}

                  {/* The reference paint. Not a link — you're already on its page. */}
                  <g>
                    <circle
                      cx={layout.target.x}
                      cy={layout.target.y}
                      r={layout.markR + TARGET_RING}
                      className="fill-none stroke-[var(--foreground)]"
                      strokeOpacity={0.45}
                      strokeDasharray="3 3"
                    />
                    <rect
                      x={layout.target.x - layout.markR - 2}
                      y={layout.target.y - layout.markR - 2}
                      width={(layout.markR + 2) * 2}
                      height={(layout.markR + 2) * 2}
                      rx={4}
                      fill={targetHex}
                      className="stroke-[var(--foreground)]"
                      strokeOpacity={0.7}
                    />
                  </g>
                </svg>

                {/* Marks. HTML anchors rather than <a> inside <svg>: SVGAElement
                    gives up real focus rings, border-radius, and Tailwind classes
                    for nothing in return.

                    DOM order is the ΔE ranking, so reading order, link order and
                    keyboard order all agree with the list view. Closest-on-top is
                    done with z-index instead — reversing the DOM to paint it would
                    read the ranking out backwards to a screen reader. */}
                <div
                  className="absolute inset-0"
                  onKeyDown={onKeyDown}
                  onMouseLeave={() => setHovered(null)}
                  role="group"
                  aria-label={`${points.length} alternatives to ${targetName}, closest first`}
                >
                  {points.map((p, i) => (
                    <Link
                      key={p.id}
                      ref={(el) => {
                        markRefs.current[i] = el;
                      }}
                      href={`/paints/${p.id}${linkQuery}`}
                      // Load-bearing: App Router prefetches static routes on
                      // viewport intersection, so leaving this on would fire ~120
                      // RSC requests the moment the plot scrolls into view.
                      prefetch={false}
                      tabIndex={i === activeIndex ? 0 : -1}
                      aria-label={`${p.name}, ${p.brand}, ${p.range}. ${matchLabel(
                        p.distance,
                      )}, ΔE ${p.distance.toFixed(1)}. ${describePoint(p, axis)}.`}
                      onFocus={() => {
                        setActive(i);
                        setHovered(i);
                      }}
                      onBlur={() => setHovered(null)}
                      // Active too, so the panel below stays on this paint once the
                      // pointer leaves the plot for the panel's own controls.
                      onMouseEnter={() => {
                        setHovered(i);
                        setActive(i);
                      }}
                      className={`absolute rounded-md border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                        p.hueUncertain
                          ? "border-dashed border-[var(--foreground)]/60"
                          : "border-border"
                      } ${hovered === i ? "ring-2 ring-ring" : ""}`}
                      style={{
                        left: p.x - layout.markR,
                        top: p.y - layout.markR,
                        width: layout.markR * 2,
                        height: layout.markR * 2,
                        backgroundColor: p.hex,
                        // Closest match highest, and whatever is hovered above all.
                        zIndex: hovered === i ? points.length + 1 : points.length - i,
                      }}
                    />
                  ))}
                </div>
              </div>
            ) : (
              // Pre-measurement: reserve the taller of the two heights so the first
              // real paint doesn't shift the page.
              <div className="h-[440px] w-full animate-pulse rounded-lg border border-border bg-muted" />
            )}
          </div>
        </div>

        {/* The x-axis label sits below the whole row, indented by the y strip's
            width plus the gap so it spans the plot and not the label column. */}
        <div
          className="mt-2 grid grid-cols-[1fr_auto_1fr] items-center gap-3 text-xs text-muted-foreground"
          style={{ paddingLeft: Y_LABEL_W + Y_LABEL_GAP }}
        >
          <span>{axis === "chroma" && ends.muted ? CHROMA_ENDS[0] : ""}</span>
          <Segmented label="Horizontal axis" value={axis} options={AXES} onChange={onAxisChange} />
          <span className="text-right">
            {axis === "chroma" && ends.vivid ? CHROMA_ENDS[1] : ""}
          </span>
        </div>

        {/* Fixed detail panel rather than a floating tooltip: it can't overflow
            the plot, and hover, focus and touch all drive the same thing. It is
            also where the collection toggle lives: a mark is 24px, with no room
            for two buttons on each of up to 120 of them. */}
        <div className="mt-3 min-h-[84px]">
          {detail ? (
            <MatchCard item={detail} linkQuery={linkQuery} />
          ) : (
            <p className="text-sm text-muted-foreground">
              No alternatives match these filters. Try widening them.
            </p>
          )}
        </div>

        {/* What the plot leaves out is always said: marks over the cap, and
            marks too tightly packed to pull apart. */}
        <figcaption className="mt-2.5 text-xs text-muted-foreground">
          {[
            layout && layout.omittedCount > 0
              ? `Closest ${points.length} of ${points.length + layout.omittedCount}`
              : "",
            layout && layout.overlapping > 0
              ? `${layout.overlapping} partly hidden by others`
              : "",
          ]
            .filter(Boolean)
            .join(" · ")}
          <span className="sr-only">
            {" "}
            Alternatives to {targetName}, placed by {axis === "hue" ? "hue shift" : "saturation"}{" "}
            across and lightness up. Press Tab to enter the plot, then the arrow keys to move
            from the closest match to the loosest.
          </span>
        </figcaption>
      </figure>
    </div>
  );
}
