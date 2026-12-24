import { thumbnailBars } from "@/lib/scheme/thumbnail";
import type { SchemeElement } from "@/lib/scheme/types";

/** Decorative: whatever it sits beside carries the scheme's name. */
export function SchemeThumbnail({
  elements,
  className = "",
}: {
  elements: SchemeElement[];
  className?: string;
}) {
  return (
    <span aria-hidden className={`flex overflow-hidden bg-muted ${className}`}>
      {thumbnailBars(elements).map((b) => (
        <i key={b.id} style={{ flexGrow: b.share, flexBasis: 0, background: b.background }} />
      ))}
    </span>
  );
}
