import { matchLabel } from "@/lib/paints/filter";

/**
 * How close a match is, in words and as the CIEDE2000 distance behind them.
 * The number is there to rank two "Very close"s; what it measures is a tooltip.
 */
export function MatchBadge({ distance }: { distance: number }) {
  // Green (close) -> amber -> muted (loose).
  const tone =
    distance < 5
      ? "text-green-700 dark:text-green-400"
      : distance < 10
        ? "text-amber-700 dark:text-amber-400"
        : "text-muted-foreground";
  return (
    <span
      className={`whitespace-nowrap text-xs font-medium ${tone}`}
      title={`Colour difference: ΔE ${distance.toFixed(1)}`}
    >
      {matchLabel(distance)} <span className="font-normal">{distance.toFixed(1)}</span>
    </span>
  );
}
