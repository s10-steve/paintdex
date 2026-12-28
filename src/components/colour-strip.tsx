/** A row of colours, for showing a brand or range at a glance. Decorative. */
export function ColourStrip({ colours, className = "" }: { colours: string[]; className?: string }) {
  return (
    <span aria-hidden className={`flex overflow-hidden ${className}`}>
      {colours.map((hex, i) => (
        <span key={i} className="flex-1" style={{ backgroundColor: hex }} />
      ))}
    </span>
  );
}
