"use client";

/**
 * The scheme on a colour wheel, under the bars: a dot per element or a dot per
 * paint, with a legend of the elements. The placement is `lib/scheme/wheel.ts`.
 *
 * - **The legend shows what the wheel shows.** By element, one merged dot in the
 *   same colour as its dot; by paint, that element's paints. Always before the
 *   name, in a column wide enough for the longest, so the names line up.
 * - **The disc is `aria-hidden`.** Everything it says in words is already said:
 *   each paint's name, role and colour is on its band in the bars above, and the
 *   legend's buttons do from the keyboard what pointing at a dot does.
 * - **Touch.** A finger's `pointerleave` fires as it lifts, which would clear
 *   the highlight the tap just asked for, so leaves from touch are ignored and a
 *   tap on the empty disc clears instead.
 */
import { useMemo, useState, type PointerEvent } from "react";
import { displayHex } from "@/lib/scheme/mix";
import type { SchemeElement } from "@/lib/scheme/types";
import { elementDots, paintDots, WHEEL_RING, type WheelMode } from "@/lib/scheme/wheel";
import type { HoverHandlers } from "../scheme-bars";
import { Segmented } from "./segmented";

const MODES = [
  { value: "elements", label: "Elements" },
  { value: "paints", label: "Paints" },
] as const;

/** Rows in one legend column before it starts a second, where there's room. */
const LEGEND_ROWS = 7;
/** Paint dots on one line of the legend before they wrap. */
const CHIPS_PER_LINE = 8;

const DOT =
  "absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card transition-opacity motion-reduce:transition-none";
const RINGED = "outline-2 outline-foreground";

/** The empty wheel, filling its `relative` parent. */
function WheelFace() {
  return (
    <>
      <div className="absolute inset-0 rounded-full" style={{ background: WHEEL_RING }} />
      <div className="absolute inset-[9px] rounded-full bg-card" />
      <div
        className="absolute inset-[9px] rounded-full opacity-10"
        style={{ background: WHEEL_RING }}
      />
    </>
  );
}

/**
 * The wheel as a picture: a dot per element and nothing to point at, for the
 * homepage's examples. Hidden from assistive tech for the card's reason, too:
 * it repeats what the bars beside it have already said in words.
 */
export function StaticWheel({ elements }: { elements: SchemeElement[] }) {
  return (
    <div aria-hidden data-testid="static-wheel" className="relative aspect-square w-full">
      <WheelFace />
      {elementDots(elements).map((d) => (
        <span
          key={d.elementId}
          className={DOT}
          style={{
            left: `${d.x}%`,
            top: `${d.y}%`,
            width: d.size,
            height: d.size,
            background: d.hex,
          }}
        />
      ))}
    </div>
  );
}

export function ColourWheel({
  elements,
  mode,
  onModeChange,
  hovered,
  hover,
}: {
  elements: SchemeElement[];
  mode: WheelMode;
  onModeChange: (mode: WheelMode) => void;
  /** The paint highlighted anywhere on the page: an editor row or a bar band. */
  hovered: string | null;
  hover: HoverHandlers;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  // The element may have been removed, or the scheme switched, since.
  const selected = elements.some((e) => e.id === picked) ? picked : null;

  const averages = useMemo(() => elementDots(elements), [elements]);
  const paints = useMemo(() => paintDots(elements), [elements]);

  const byElement = mode === "elements";
  const active =
    selected ?? elements.find((e) => e.paints.some((p) => p.id === hovered))?.id ?? null;

  const clear = () => {
    setPicked(null);
    hover.unmark();
  };
  const leave = (e: PointerEvent) => {
    if (e.pointerType !== "touch") clear();
  };

  const longest = Math.max(1, ...elements.map((e) => e.paints.length));
  const chipsWidth = Math.min(longest, CHIPS_PER_LINE) * 12 + 4;

  return (
    <section
      aria-label="Colour wheel"
      className="@container mt-4 rounded-xl border border-border bg-card p-5 shadow-sm"
    >
      <div className="flex flex-col gap-5 @md:flex-row @md:gap-8 @2xl:gap-10">
        <div
          aria-hidden
          data-testid="wheel-disc"
          className="relative aspect-square w-full max-w-[290px] flex-none self-center @md:w-[46%]"
          onPointerDown={clear}
        >
          <WheelFace />

          {byElement &&
            averages.map((d) => (
              <span
                key={d.elementId}
                data-dot="element"
                className={`${DOT} ${active === d.elementId ? `z-10 ${RINGED}` : ""}`}
                style={{
                  left: `${d.x}%`,
                  top: `${d.y}%`,
                  width: d.size,
                  height: d.size,
                  background: d.hex,
                  opacity: selected && selected !== d.elementId ? 0.25 : 1,
                }}
                onPointerDown={(e) => e.stopPropagation()}
                onPointerEnter={() => setPicked(d.elementId)}
                onPointerLeave={leave}
              />
            ))}

          {/* The element being pointed at opens up into its paints, on top of
              its own average, which would otherwise hide the nearest of them. */}
          {byElement &&
            selected &&
            paints
              .filter((d) => d.elementIds.includes(selected))
              .map((d) => (
                <span
                  key={d.key}
                  data-dot="part"
                  className={`${DOT} pointer-events-none z-20 h-3.5 w-3.5`}
                  style={{ left: `${d.x}%`, top: `${d.y}%`, background: d.hex }}
                />
              ))}

          {!byElement &&
            paints.map((d) => {
              const on = !selected && hovered !== null && d.paintIds.includes(hovered);
              return (
                <span key={d.key}>
                  <span
                    data-dot="paint"
                    className={`${DOT} h-5 w-5 ${on ? `z-10 ${RINGED}` : ""}`}
                    style={{
                      left: `${d.x}%`,
                      top: `${d.y}%`,
                      background: d.hex,
                      opacity: selected && !d.elementIds.includes(selected) ? 0.15 : 1,
                    }}
                    onPointerDown={(e) => e.stopPropagation()}
                    onPointerEnter={() => {
                      setPicked(null);
                      hover.mark(d.paintIds[0]);
                    }}
                    onPointerLeave={leave}
                  />
                  {on && (
                    <span
                      className="pointer-events-none absolute z-20 max-w-full truncate rounded-md bg-foreground px-2 py-0.5 text-xs font-medium text-background"
                      // Shifted by its own position across the disc, so a label
                      // near either edge stays inside: the column scrolls, and
                      // an overhang would give it a sideways scrollbar.
                      style={{
                        left: `${d.x}%`,
                        top: `${d.y}%`,
                        transform: `translate(-${d.x}%, -36px)`,
                      }}
                    >
                      {d.label}
                    </span>
                  )}
                </span>
              );
            })}
        </div>

        <div className="flex min-w-0 flex-1 flex-col">
          <ul
            className={`my-auto grid gap-x-2 ${
              elements.length > LEGEND_ROWS
                ? "@2xl:auto-cols-fr @2xl:grid-flow-col @2xl:grid-rows-[repeat(var(--rows),auto)]"
                : ""
            }`}
            style={{
              ["--rows" as string]: Math.max(LEGEND_ROWS, Math.ceil(elements.length / 2)),
            }}
          >
            {elements.map((e) => {
              const average = averages.find((d) => d.elementId === e.id)?.hex ?? "var(--muted)";
              return (
                <li key={e.id} className="min-w-0">
                  <button
                    type="button"
                    aria-pressed={selected === e.id}
                    onClick={() => setPicked(e.id)}
                    onFocus={() => setPicked(e.id)}
                    onBlur={() => setPicked(null)}
                    onPointerEnter={() => setPicked(e.id)}
                    onPointerLeave={leave}
                    className={`flex min-h-[34px] w-full items-center gap-3 rounded-lg px-2.5 py-1.5 text-left text-[13.5px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      selected === e.id || (byElement && active === e.id) ? "bg-muted" : ""
                    }`}
                  >
                    {byElement ? (
                      <i
                        data-legend="average"
                        className="h-5 w-5 flex-none rounded-full ring-1 ring-inset ring-foreground/20"
                        style={{ background: average }}
                      />
                    ) : (
                      <span className="flex flex-none flex-wrap gap-y-1" style={{ width: chipsWidth }}>
                        {e.paints.map((p) => (
                          <i
                            key={p.id}
                            data-legend="paint"
                            className="-mr-1 h-4 w-4 flex-none rounded-full border-2 border-card ring-1 ring-inset ring-foreground/20"
                            style={{ background: displayHex(p) }}
                          />
                        ))}
                      </span>
                    )}
                    <span className="min-w-0 truncate">{e.name || "Unnamed"}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="mt-3 flex justify-end">
            <Segmented
              label="Colour wheel dots"
              value={mode}
              options={MODES}
              onChange={(next) => {
                setPicked(null);
                onModeChange(next);
              }}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
