"use client";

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
}: {
  /** Accessible name of the group; it isn't shown. */
  label: string;
  value: T;
  options: ReadonlyArray<{ value: T; label: string }>;
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-lg bg-muted p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={`h-[26px] rounded-md px-3 text-[12.5px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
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
