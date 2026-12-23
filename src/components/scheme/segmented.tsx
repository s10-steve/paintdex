"use client";

import type { ReactNode } from "react";

/**
 * A pair (or more) of views of the same thing, one of them showing.
 *
 * Both choices are always visible, which is why it isn't a switch: "Blend
 * colours, off" leaves you to work out what off looks like. Plain
 * `aria-pressed` buttons in a named group, so Tab and Enter are all it needs.
 */
export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  full = false,
}: {
  /** Accessible name of the group; it isn't shown. */
  label: string;
  value: T;
  /**
   * `name` is the accessible name, for a label shortened to fit. It has to
   * contain the visible words, or speech input can't find the button.
   */
  options: ReadonlyArray<{ value: T; label: ReactNode; name?: string }>;
  onChange: (value: T) => void;
  /** Stretch across the container, sharing it out between the options. */
  full?: boolean;
}) {
  return (
    <div role="group" aria-label={label} className={`rounded-lg bg-muted p-0.5 ${full ? "flex" : "inline-flex"}`}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          aria-label={o.name}
          onClick={() => onChange(o.value)}
          className={`h-[26px] whitespace-nowrap rounded-md text-[12.5px] ${full ? "flex-auto px-1.5" : "px-3"} transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
            value === o.value
              ? "bg-card text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
